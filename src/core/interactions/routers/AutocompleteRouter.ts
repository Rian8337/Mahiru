import type { Bot } from "@core/Bot";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import {
    Collection,
    type AutocompleteInteraction,
    type BaseInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";
import type { IAutocompleteInteractionHandler } from "../handlers";
import type { InteractionHandlerContext } from "../InteractionHandlerContext";
import { InteractionKind } from "../InteractionKind";
import { buildSubcommandKey } from "../routing";
import type { ClassHandlerEntry, LegacyHandlerEntry } from "./HandlerEntry";
import type {
    CommandTreeModel,
    IAutocompleteResolver,
    IAutocompleteTreeSource,
    IInteractionRouter,
} from "./IInteractionRouter";
import {
    describeDuplicate,
    describeIncompleteHandler,
    hasMembers,
} from "./routerSupport";

interface AutocompleteNode {
    readonly handler: IAutocompleteInteractionHandler;
    readonly groups: Map<string, IAutocompleteInteractionHandler>;
    readonly subcommands: Map<string, IAutocompleteInteractionHandler>;
}

// A group or subcommand handler that was added while its parent was not. It is
// kept so that `validate` can report it with the cause.
interface Orphan {
    readonly description: string;
    readonly command: string;
    readonly key: string;
}

function isAutocompleteHandler(
    value: unknown,
): value is IAutocompleteInteractionHandler {
    return hasMembers(value, [], ["run"]);
}

/**
 * The router of autocomplete interactions.
 *
 * The handlers of a command form a tree that mirrors the command's own tree:
 * the command's handler, then its groups' and subcommands' handlers.
 */
@MultiInjectable(dependencyTokens.interactionRouter)
export class AutocompleteRouter
    implements
        IInteractionRouter,
        IAutocompleteResolver,
        IAutocompleteTreeSource
{
    readonly kinds = [InteractionKind.Autocomplete];

    private readonly nodes = new Map<string, AutocompleteNode>();

    private readonly orphans: Orphan[] = [];

    private readonly errors: string[] = [];

    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
    ) {}

    canRoute(interaction: BaseInteraction): boolean {
        return interaction.isAutocomplete();
    }

    addHandler(entry: ClassHandlerEntry): void {
        if (entry.kind !== InteractionKind.Autocomplete) {
            throw new TypeError(
                `AutocompleteRouter does not take ${InteractionKind[entry.kind]} handlers.`,
            );
        }

        if (!isAutocompleteHandler(entry.instance)) {
            this.errors.push(
                describeIncompleteHandler(entry.file, "Autocomplete"),
            );

            return;
        }

        const handler = entry.instance;
        const node = this.nodes.get(entry.command);

        switch (entry.level) {
            case "command":
                if (node) {
                    this.errors.push(
                        `Autocomplete handler "${entry.command}" is registered twice.`,
                    );
                } else {
                    this.nodes.set(entry.command, {
                        handler,
                        groups: new Map(),
                        subcommands: new Map(),
                    });
                }

                return;

            case "group":
                if (!node) {
                    this.orphans.push({
                        description: "Autocomplete subcommand group",
                        command: entry.command,
                        key: entry.key,
                    });
                } else {
                    this.addUnique(node.groups, entry.key, handler);
                }

                return;

            case "subcommand":
                if (
                    !node ||
                    (entry.groupKey !== null &&
                        !node.groups.has(entry.groupKey))
                ) {
                    this.orphans.push({
                        description: "Autocomplete subcommand",
                        command: entry.command,
                        key: entry.key,
                    });
                } else {
                    this.addUnique(node.subcommands, entry.key, handler);
                }

                return;
        }
    }

    addLegacy(entry: LegacyHandlerEntry): void {
        if (entry.kind !== InteractionKind.Autocomplete) {
            throw new TypeError(
                `AutocompleteRouter does not take legacy ${InteractionKind[entry.kind]} handlers.`,
            );
        }

        const { autocomplete } = this.client.interactions;

        if (entry.level === "command") {
            autocomplete.set(entry.command, {
                ...entry.module,
                subcommandGroups: new Collection(),
                subcommands: new Collection(),
            });

            return;
        }

        if (this.nodes.has(entry.command)) {
            this.errors.push(
                `Legacy autocomplete handler "${entry.key}" is inside the tree of class-based command "${entry.command}". A command tree must be either all legacy or all class-based.`,
            );

            return;
        }

        // A missing legacy parent means that its module was invalid, which has
        // been reported already.
        const parent = autocomplete.get(entry.command);

        if (entry.level === "group") {
            parent?.subcommandGroups.set(entry.key, entry.module);
        } else {
            parent?.subcommands.set(entry.key, entry.module);
        }
    }

    resolveAutocomplete(
        interaction: AutocompleteInteraction,
    ):
        | ((
              context: InteractionHandlerContext<AutocompleteInteraction>,
          ) => Promise<void>)
        | undefined {
        const command = interaction.commandName;
        const node = this.nodes.get(command);

        if (node) {
            const group = interaction.options.getSubcommandGroup(false);
            const subcommand = interaction.options.getSubcommand(false);

            // The most specific handler wins, and the command's own handler
            // answers when there is no more specific one.
            const handler =
                (subcommand
                    ? node.subcommands.get(
                          buildSubcommandKey(command, group, subcommand),
                      )
                    : undefined) ??
                (group
                    ? node.groups.get(buildSubcommandKey(command, group, null))
                    : undefined) ??
                node.handler;

            return (context) => handler.run(context);
        }

        const legacy = this.client.interactions.autocomplete.get(command);

        if (!legacy) {
            return undefined;
        }

        return async ({ interaction: autocomplete }) => {
            await legacy.run(this.client, autocomplete);
        };
    }

    getAutocompleteTrees(): ReadonlyMap<string, CommandTreeModel> {
        const trees = new Map<string, CommandTreeModel>();

        for (const name of this.client.interactions.autocomplete.keys()) {
            trees.set(name, "legacy");
        }

        for (const name of this.nodes.keys()) {
            trees.set(name, "classBased");
        }

        return trees;
    }

    *validate(): Generator<string> {
        yield* this.errors;

        for (const orphan of this.orphans) {
            yield this.client.interactions.autocomplete.has(orphan.command)
                ? `${orphan.description} "${orphan.key}" is class-based but its command "${orphan.command}" is legacy. A command tree must be either all legacy or all class-based.`
                : `${orphan.description} "${orphan.key}" has no parent among the class-based handlers: autocomplete handler "${orphan.command}" or its group is missing.`;
        }

        for (const name of this.nodes.keys()) {
            if (this.client.interactions.autocomplete.has(name)) {
                yield describeDuplicate("Autocomplete handler", name);
            }
        }
    }

    private addUnique(
        map: Map<string, IAutocompleteInteractionHandler>,
        key: string,
        handler: IAutocompleteInteractionHandler,
    ): void {
        if (map.has(key)) {
            this.errors.push(
                `Autocomplete handler "${key}" is registered twice.`,
            );

            return;
        }

        map.set(key, handler);
    }
}
