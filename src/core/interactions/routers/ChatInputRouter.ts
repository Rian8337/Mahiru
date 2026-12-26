import type { Bot } from "@core/Bot";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { II18nService } from "@services/i18n/II18nService";
import { PermissionHelper } from "@utils/helpers/PermissionHelper";
import type { InteractionHandlerContext } from "../InteractionHandlerContext";
import type { CachedSlashCommand } from "@structures/core/CachedSlashCommand";
import { CommandHelper } from "@utils/helpers/CommandHelper";
import {
    ApplicationCommandOptionType,
    ApplicationCommandType,
    ApplicationIntegrationType,
    Collection,
    PermissionsBitField,
    type APIApplicationCommandBasicOption,
    type APIApplicationCommandOption,
    type APIApplicationCommandSubcommandOption,
    type ApplicationCommandOptionData,
    type ApplicationCommandSubCommandData,
    type ApplicationCommandSubGroupData,
    type BaseInteraction,
    type ChatInputCommandInteraction,
    type PermissionsString,
    type RESTPostAPIApplicationCommandsJSONBody,
    type RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import { inject } from "@dependencies/inject";
import type {
    IChatInputInteractionHandler,
    ISubcommandGroupInteractionHandler,
    ISubcommandInteractionHandler,
} from "../handlers";
import { InteractionKind } from "../InteractionKind";
import type { Permission } from "../Permission";
import type { ResolvedTarget } from "../ResolvedTarget";
import { buildSubcommandKey } from "../routing";
import type { ClassHandlerEntry, LegacyHandlerEntry } from "./HandlerEntry";
import {
    isAutocompleteTreeSource,
    type IApplicationCommandSource,
    type IInteractionRouter,
    type ILegacyProjector,
    type IPeerValidator,
    type ITargetResolver,
} from "./IInteractionRouter";
import {
    defaultContexts,
    defaultIntegrationTypes,
    describeDuplicate,
    describeError,
    describeIncompleteHandler,
    hasMembers,
    mergeMeta,
    narrowContext,
    narrowToChatInput,
    type RunMeta,
} from "./routerSupport";

interface SubcommandGroupNode {
    readonly handler: ISubcommandGroupInteractionHandler;
    readonly subcommands: Map<string, ISubcommandInteractionHandler>;
}

// Groups and their subcommands are nested so that the command's JSON can be
// assembled in folder order.
interface ChatInputNode {
    readonly handler: IChatInputInteractionHandler;
    readonly groups: Map<string, SubcommandGroupNode>;
    readonly subcommands: Map<string, ISubcommandInteractionHandler>;
}

// A subcommand or group that was added while its parent was not. It is kept so
// that `validate` can report it with the cause.
interface Orphan {
    readonly description: string;
    readonly command: string;
    readonly key: string;
}

function isChatInputHandler(
    value: unknown,
): value is IChatInputInteractionHandler {
    return hasMembers(value, ["data", "meta"]);
}

function isSubcommandGroupHandler(
    value: unknown,
): value is ISubcommandGroupInteractionHandler {
    return hasMembers(value, ["data", "meta"]);
}

function isSubcommandHandler(
    value: unknown,
): value is ISubcommandInteractionHandler {
    return hasMembers(value, ["data", "meta"], ["run"]);
}

function isDiscordPermission(
    permission: Permission,
): permission is PermissionsString {
    return permission !== "BotOwner" && permission !== "Special";
}

// Reproduces how `/deploy` has derived the default member permissions of a
// legacy command from its `permissions`.
function deriveDefaultMemberPermissions(
    permissions: readonly Permission[] | undefined,
    integrationTypes: readonly ApplicationIntegrationType[] | undefined,
): string | null {
    if (
        !permissions ||
        !integrationTypes?.includes(ApplicationIntegrationType.GuildInstall)
    ) {
        return null;
    }

    if (permissions.includes("BotOwner")) {
        return PermissionsBitField.Flags.Administrator.toString();
    }

    if (permissions.includes("Special")) {
        return null;
    }

    return new PermissionsBitField(
        permissions.filter(isDiscordPermission),
    ).bitfield.toString();
}

// Maps only what the legacy readers of a command's options, such as the help
// command, use: the type, name, description and whether it is required.
function mapValueOptionIntoLegacy(
    option: APIApplicationCommandBasicOption,
): Exclude<
    ApplicationCommandOptionData,
    ApplicationCommandSubGroupData | ApplicationCommandSubCommandData
> {
    const { name, description, required } = option;

    switch (option.type) {
        case ApplicationCommandOptionType.String:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.Integer:
        case ApplicationCommandOptionType.Number:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.Boolean:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.User:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.Channel:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.Role:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.Mentionable:
            return { type: option.type, name, description, required };
        case ApplicationCommandOptionType.Attachment:
            return { type: option.type, name, description, required };
    }
}

function mapSubcommandIntoLegacy(
    option: APIApplicationCommandSubcommandOption,
): ApplicationCommandSubCommandData {
    return {
        type: option.type,
        name: option.name,
        description: option.description,
        options: (option.options ?? []).map(mapValueOptionIntoLegacy),
    };
}

function mapOptionIntoLegacy(
    option: APIApplicationCommandOption,
): ApplicationCommandOptionData {
    switch (option.type) {
        case ApplicationCommandOptionType.SubcommandGroup:
            return {
                type: option.type,
                name: option.name,
                description: option.description,
                options: (option.options ?? []).map(mapSubcommandIntoLegacy),
            };
        case ApplicationCommandOptionType.Subcommand:
            return mapSubcommandIntoLegacy(option);
        default:
            return mapValueOptionIntoLegacy(option);
    }
}

/**
 * The router of chat input commands, including their subcommand groups and subcommands.
 *
 * A command's whole tree is either legacy or class-based.
 */
@MultiInjectable(dependencyTokens.interactionRouter)
export class ChatInputRouter
    implements
        IInteractionRouter,
        ITargetResolver,
        IApplicationCommandSource,
        ILegacyProjector,
        IPeerValidator
{
    readonly kinds = [
        InteractionKind.ChatInput,
        InteractionKind.SubcommandGroup,
        InteractionKind.Subcommand,
    ];

    private readonly nodes = new Map<string, ChatInputNode>();

    private readonly orphans: Orphan[] = [];

    private readonly errors: string[] = [];

    // The descriptors that `projectIntoLegacy` added, so that they are not
    // taken for legacy handlers.
    private readonly projectedCommands = new Map<string, CachedSlashCommand>();

    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    canRoute(interaction: BaseInteraction): boolean {
        return interaction.isChatInputCommand();
    }

    addHandler(entry: ClassHandlerEntry): void {
        switch (entry.kind) {
            case InteractionKind.ChatInput:
                if (!isChatInputHandler(entry.instance)) {
                    this.errors.push(
                        describeIncompleteHandler(entry.file, "ChatInput"),
                    );
                } else if (this.nodes.has(entry.name)) {
                    this.errors.push(
                        `Chat input command "${entry.name}" is registered twice.`,
                    );
                } else {
                    this.nodes.set(entry.name, {
                        handler: entry.instance,
                        groups: new Map(),
                        subcommands: new Map(),
                    });
                }

                return;

            case InteractionKind.SubcommandGroup: {
                if (!isSubcommandGroupHandler(entry.instance)) {
                    this.errors.push(
                        describeIncompleteHandler(
                            entry.file,
                            "SubcommandGroup",
                        ),
                    );

                    return;
                }

                const node = this.nodes.get(entry.command);

                if (!node) {
                    this.orphans.push({
                        description: "Subcommand group",
                        command: entry.command,
                        key: entry.key,
                    });
                } else if (node.groups.has(entry.key)) {
                    this.errors.push(
                        `Subcommand group "${entry.key}" is registered twice.`,
                    );
                } else {
                    node.groups.set(entry.key, {
                        handler: entry.instance,
                        subcommands: new Map(),
                    });
                }

                return;
            }

            case InteractionKind.Subcommand: {
                if (!isSubcommandHandler(entry.instance)) {
                    this.errors.push(
                        describeIncompleteHandler(entry.file, "Subcommand"),
                    );

                    return;
                }

                const node = this.nodes.get(entry.command);

                const subcommands =
                    entry.groupKey === null
                        ? node?.subcommands
                        : node?.groups.get(entry.groupKey)?.subcommands;

                if (!subcommands) {
                    this.orphans.push({
                        description: "Subcommand",
                        command: entry.command,
                        key: entry.key,
                    });
                } else if (subcommands.has(entry.key)) {
                    this.errors.push(
                        `Subcommand "${entry.key}" is registered twice.`,
                    );
                } else {
                    subcommands.set(entry.key, entry.instance);
                }

                return;
            }

            default:
                throw new TypeError(
                    `ChatInputRouter does not take ${InteractionKind[entry.kind]} handlers.`,
                );
        }
    }

    addLegacy(entry: LegacyHandlerEntry): void {
        const { chatInput } = this.client.interactions;

        switch (entry.kind) {
            case InteractionKind.ChatInput:
                chatInput.set(entry.name, {
                    ...entry.module,
                    subcommandGroups: new Collection(),
                    subcommands: new Collection(),
                });

                // Sort command alphabetically by name so that autocomplete
                // returns command list in order.
                chatInput.sort((_, __, a, b) => a.localeCompare(b));

                return;

            case InteractionKind.SubcommandGroup:
                if (
                    this.reportLegacyInClassBasedTree(entry.command, entry.key)
                ) {
                    return;
                }

                // A missing legacy parent means that its module was invalid,
                // which has been reported already.
                chatInput
                    .get(entry.command)
                    ?.subcommandGroups.set(entry.key, entry.module);

                return;

            case InteractionKind.Subcommand:
                if (
                    this.reportLegacyInClassBasedTree(entry.command, entry.key)
                ) {
                    return;
                }

                chatInput
                    .get(entry.command)
                    ?.subcommands.set(entry.key, entry.module);

                return;

            default:
                throw new TypeError(
                    `ChatInputRouter does not take legacy ${InteractionKind[entry.kind]} handlers.`,
                );
        }
    }

    resolve(interaction: BaseInteraction): ResolvedTarget | undefined {
        if (!interaction.isChatInputCommand()) {
            return undefined;
        }

        const node = this.nodes.get(interaction.commandName);

        return node
            ? this.resolveClassBased(interaction, node)
            : this.resolveLegacy(interaction);
    }

    getApplicationCommandJSON(
        name: string,
        type: ApplicationCommandType,
    ): RESTPostAPIApplicationCommandsJSONBody | undefined {
        if (type !== ApplicationCommandType.ChatInput) {
            return undefined;
        }

        const node = this.nodes.get(name);

        return node ? this.buildJSON(node) : undefined;
    }

    projectIntoLegacy(client: Bot): void {
        const { chatInput } = client.interactions;

        for (const [name, node] of this.nodes) {
            const { handler } = node;
            const json = this.buildJSON(node);
            const builderJSON = handler.data.toJSON();

            const descriptor: CachedSlashCommand = {
                category: handler.meta.category,
                config: {
                    name,
                    description: handler.data.description,
                    options: (json.options ?? []).map(mapOptionIntoLegacy),
                    example: [...handler.meta.examples],
                    permissions: handler.meta.permissions,
                    contexts: builderJSON.contexts ?? undefined,
                    integrationTypes:
                        builderJSON.integration_types ?? undefined,
                    cooldown: handler.meta.cooldown,
                    replyEphemeral: handler.meta.replyEphemeral,
                    instantDeferInDebug: handler.meta.instantDeferInDebug,
                },
                // Migrated commands are dispatched by the interaction pipeline.
                // `async` keeps the error from escaping a caller's `.catch`.
                run: async () => {
                    throw new Error(
                        `The command "${name}" is run by the interaction pipeline, not through the legacy command collection.`,
                    );
                },
                subcommandGroups: new Collection(),
                subcommands: new Collection(),
            };

            chatInput.set(name, descriptor);
            this.projectedCommands.set(name, descriptor);
        }

        // Sorts so that the order matches what the loader gives legacy commands.
        chatInput.sort((_, __, a, b) => a.localeCompare(b));
    }

    *validate(): Generator<string> {
        yield* this.errors;

        for (const orphan of this.orphans) {
            yield this.getLegacyCommand(orphan.command)
                ? `${orphan.description} "${orphan.key}" is class-based but its command "${orphan.command}" is legacy. A command tree must be either all legacy or all class-based.`
                : `${orphan.description} "${orphan.key}" has no parent among the class-based handlers: command "${orphan.command}" or its group is missing.`;
        }

        for (const [name, node] of this.nodes) {
            yield* this.validateNode(name, node);
        }
    }

    *validateAgainst(peers: readonly IInteractionRouter[]): Generator<string> {
        for (const peer of peers) {
            if (!isAutocompleteTreeSource(peer)) {
                continue;
            }

            for (const [name, model] of peer.getAutocompleteTrees()) {
                if (this.nodes.has(name) && model === "legacy") {
                    yield `Command "${name}" is class-based but its autocomplete tree is legacy. A command tree must be either all legacy or all class-based.`;
                } else if (
                    this.getLegacyCommand(name) &&
                    model === "classBased"
                ) {
                    yield `The autocomplete tree of command "${name}" is class-based but the command is legacy. A command tree must be either all legacy or all class-based.`;
                }
            }
        }
    }

    // Records and reports whether a legacy handler is inside a class-based tree.
    private reportLegacyInClassBasedTree(
        command: string,
        key: string,
    ): boolean {
        if (!this.nodes.has(command)) {
            return false;
        }

        this.errors.push(
            `Legacy handler "${key}" is inside the tree of class-based command "${command}". A command tree must be either all legacy or all class-based.`,
        );

        return true;
    }

    // Gets a legacy command that the router did not project itself.
    private getLegacyCommand(name: string): CachedSlashCommand | undefined {
        const legacy = this.client.interactions.chatInput.get(name);

        return legacy !== undefined &&
            this.projectedCommands.get(name) !== legacy
            ? legacy
            : undefined;
    }

    private resolveClassBased(
        interaction: ChatInputCommandInteraction,
        node: ChatInputNode,
    ): ResolvedTarget | undefined {
        const name = interaction.commandName;
        const groupName = interaction.options.getSubcommandGroup(false);
        const subcommandName = interaction.options.getSubcommand(false);

        const groupKey = groupName
            ? buildSubcommandKey(name, groupName, null)
            : undefined;

        const group = groupKey ? node.groups.get(groupKey) : undefined;

        if (groupKey && !group) {
            return undefined;
        }

        const subcommandKey = subcommandName
            ? buildSubcommandKey(name, groupName, subcommandName)
            : undefined;

        const subcommand = subcommandKey
            ? (group?.subcommands ?? node.subcommands).get(subcommandKey)
            : undefined;

        if (subcommandKey && !subcommand) {
            return undefined;
        }

        if (!subcommand && !node.handler.run) {
            return undefined;
        }

        const metas: RunMeta[] = [node.handler.meta];

        if (group) {
            metas.push(group.handler.meta);
        }

        if (subcommand) {
            metas.push(subcommand.meta);
        }

        return {
            kind: InteractionKind.ChatInput,
            logName: name,
            topLevelPermissions: node.handler.meta.permissions,
            ...mergeMeta(metas),
            group: groupKey,
            subcommand: subcommandKey,
            run: async (context) => {
                await this.runChain(
                    narrowContext(context, narrowToChatInput),
                    node,
                    group,
                    subcommand,
                );
            },
        };
    }

    // Runs the chain in the order of `CommandHelper.runSlashSubOrGroup`: the
    // command's hook, the group's permissions and hook, then the subcommand's
    // permissions and `run`.
    private async runChain(
        context: InteractionHandlerContext<ChatInputCommandInteraction>,
        node: ChatInputNode,
        group: SubcommandGroupNode | undefined,
        subcommand: ISubcommandInteractionHandler | undefined,
    ): Promise<void> {
        if (!subcommand) {
            await node.handler.run?.(context);

            return;
        }

        if (!(await (node.handler.beforeSubcommand?.(context) ?? true))) {
            return;
        }

        if (group) {
            if (
                !(await this.checkPermissions(
                    context,
                    group.handler.meta.permissions,
                ))
            ) {
                return;
            }

            if (!(await (group.handler.beforeSubcommand?.(context) ?? true))) {
                return;
            }
        }

        if (
            !(await this.checkPermissions(context, subcommand.meta.permissions))
        ) {
            return;
        }

        await subcommand.run(context);
    }

    // Replies with a rejection and returns `false` if the user lacks the permissions.
    private async checkPermissions(
        {
            interaction,
            language,
        }: InteractionHandlerContext<ChatInputCommandInteraction>,
        permissions: Permission[] | undefined,
    ): Promise<boolean> {
        if (
            !permissions ||
            CommandHelper.userFulfillsCommandPermission(
                interaction,
                permissions,
            )
        ) {
            return true;
        }

        interaction.ephemeral = true;

        await this.responder.reply(interaction, {
            content: this.formatter.formatReject(
                // The same wording as `PermissionStep`.
                `${this.i18n.translate(
                    language,
                    "interactionPipeline:noPermissionToExecuteCommand",
                )} ${this.i18n.translate(
                    language,
                    "interactionPipeline:requiredPermissions",
                    {
                        permissions:
                            PermissionHelper.getPermissionString(permissions),
                    },
                )}`,
            ),
        });

        return false;
    }

    private resolveLegacy(
        interaction: ChatInputCommandInteraction,
    ): ResolvedTarget | undefined {
        const name = interaction.commandName;
        const command = this.client.interactions.chatInput.get(name);

        if (!command) {
            return undefined;
        }

        const groupName = interaction.options.getSubcommandGroup(false);
        const subcommandName = interaction.options.getSubcommand(false);

        const groupKey = groupName
            ? buildSubcommandKey(name, groupName, null)
            : undefined;

        const subcommandKey = subcommandName
            ? buildSubcommandKey(name, groupName, subcommandName)
            : undefined;

        const group = groupKey
            ? command.subcommandGroups.get(groupKey)
            : undefined;

        const subcommand = subcommandKey
            ? command.subcommands.get(subcommandKey)
            : undefined;

        const metas: RunMeta[] = [command.config];

        if (subcommand?.config) {
            metas.push(subcommand.config);
        }

        if (group?.config) {
            metas.push(group.config);
        }

        return {
            kind: InteractionKind.ChatInput,
            logName: name,
            topLevelPermissions: command.config.permissions,
            ...mergeMeta(metas),
            group: group ? groupKey : undefined,
            subcommand: subcommand ? subcommandKey : undefined,
            run: async ({ interaction }) => {
                await command.run(this.client, narrowToChatInput(interaction));
            },
        };
    }

    // Builds the JSON of a command with its groups and subcommands attached in
    // the order they were added, and with what `/deploy` adds to a legacy
    // command's data.
    private buildJSON(
        node: ChatInputNode,
    ): RESTPostAPIChatInputApplicationCommandsJSONBody {
        const json = node.handler.data.toJSON();

        const groups = [...node.groups.values()].map(
            ({ handler, subcommands }) => {
                const groupJSON = handler.data.toJSON();

                return {
                    ...groupJSON,
                    options: [
                        ...(groupJSON.options ?? []),
                        ...[...subcommands.values()].map((subcommand) =>
                            subcommand.data.toJSON(),
                        ),
                    ],
                };
            },
        );

        const subcommands = [...node.subcommands.values()].map((subcommand) =>
            subcommand.data.toJSON(),
        );

        return {
            ...json,
            options: [...(json.options ?? []), ...groups, ...subcommands],
            default_member_permissions: deriveDefaultMemberPermissions(
                node.handler.meta.permissions,
                json.integration_types ?? undefined,
            ),
            contexts: json.contexts ?? defaultContexts,
            integration_types:
                json.integration_types ?? defaultIntegrationTypes,
        };
    }

    private *validateNode(
        name: string,
        node: ChatInputNode,
    ): Generator<string> {
        const { handler } = node;

        if (this.getLegacyCommand(name)) {
            yield describeDuplicate("Chat input command", name);
        }

        if (handler.data.name !== name) {
            yield `Command folder "${name}" contains a command that its builder names "${handler.data.name}".`;
        }

        const json = yield* this.validateBuilder(`Command "${name}"`, () =>
            handler.data.toJSON(),
        );

        const hasChildren = node.groups.size + node.subcommands.size > 0;

        if (hasChildren && handler.run) {
            yield `Command "${name}" has subcommands, so it must not define run.`;
        }

        if (!hasChildren && !handler.run) {
            yield `Command "${name}" defines neither run nor subcommands.`;
        }

        if (hasChildren && json?.options?.length) {
            yield `Command "${name}" has subcommands, so its builder must not define options.`;
        }

        for (const [groupKey, group] of node.groups) {
            yield* this.validateChild(
                "Subcommand group",
                `${name}-`,
                groupKey,
                group.handler.data.name,
                () => group.handler.data.toJSON(),
            );

            for (const [key, subcommand] of group.subcommands) {
                yield* this.validateChild(
                    "Subcommand",
                    `${groupKey}-`,
                    key,
                    subcommand.data.name,
                    () => subcommand.data.toJSON(),
                );
            }
        }

        for (const [key, subcommand] of node.subcommands) {
            yield* this.validateChild(
                "Subcommand",
                `${name}-`,
                key,
                subcommand.data.name,
                () => subcommand.data.toJSON(),
            );
        }
    }

    // Checks that a subcommand or group is named after its file, which is its
    // parent's key, a dash and then its own name.
    private *validateChild(
        description: string,
        prefix: string,
        key: string,
        builderName: string,
        buildJSON: () => unknown,
    ): Generator<string> {
        if (!key.startsWith(prefix)) {
            yield `${description} file "${key}" must have a name that starts with "${prefix}".`;

            return;
        }

        const derivedName = key.slice(prefix.length);

        if (derivedName !== builderName) {
            yield `${description} file "${key}" contains a ${description.toLowerCase()} that its builder names "${builderName}", not "${derivedName}".`;
        }

        yield* this.validateBuilder(`${description} "${key}"`, buildJSON);
    }

    // Builds a definition to find out whether the builder is valid, and
    // returns the definition if it is.
    private *validateBuilder<T>(
        description: string,
        buildJSON: () => T,
    ): Generator<string, T | undefined> {
        try {
            return buildJSON();
        } catch (error) {
            yield `${description} has an invalid definition: ${describeError(error)}`;

            return undefined;
        }
    }
}
