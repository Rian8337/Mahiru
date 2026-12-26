import type { Bot } from "@core/Bot";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import {
    ApplicationCommandType,
    type BaseInteraction,
    type Collection,
    type RESTPostAPIApplicationCommandsJSONBody,
} from "discord.js";
import { inject } from "@dependencies/inject";
import type {
    IMessageContextMenuInteractionHandler,
    IUserContextMenuInteractionHandler,
} from "../handlers";
import { InteractionKind } from "../InteractionKind";
import type { ResolvedTarget } from "../ResolvedTarget";
import type { ClassHandlerEntry, LegacyHandlerEntry } from "./HandlerEntry";
import type {
    IApplicationCommandSource,
    IInteractionRouter,
    ITargetResolver,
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
    narrowToMessageContextMenu,
    narrowToUserContextMenu,
} from "./routerSupport";

function isUserContextMenuHandler(
    value: unknown,
): value is IUserContextMenuInteractionHandler {
    return hasMembers(value, ["data", "meta"], ["run"]);
}

function isMessageContextMenuHandler(
    value: unknown,
): value is IMessageContextMenuInteractionHandler {
    return hasMembers(value, ["data", "meta"], ["run"]);
}

/**
 * The router of user and message context menu commands.
 */
@MultiInjectable(dependencyTokens.interactionRouter)
export class ContextMenuRouter
    implements IInteractionRouter, ITargetResolver, IApplicationCommandSource
{
    readonly kinds = [
        InteractionKind.UserContextMenu,
        InteractionKind.MessageContextMenu,
    ];

    private readonly userHandlers = new Map<
        string,
        IUserContextMenuInteractionHandler
    >();

    private readonly messageHandlers = new Map<
        string,
        IMessageContextMenuInteractionHandler
    >();

    private readonly errors: string[] = [];

    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
    ) {}

    canRoute(interaction: BaseInteraction): boolean {
        return (
            interaction.isUserContextMenuCommand() ||
            interaction.isMessageContextMenuCommand()
        );
    }

    addHandler(entry: ClassHandlerEntry): void {
        switch (entry.kind) {
            case InteractionKind.UserContextMenu:
                if (isUserContextMenuHandler(entry.instance)) {
                    this.addUnique(
                        this.userHandlers,
                        entry.instance,
                        "User context menu command",
                    );
                } else {
                    this.errors.push(
                        describeIncompleteHandler(
                            entry.file,
                            "UserContextMenu",
                        ),
                    );
                }

                return;

            case InteractionKind.MessageContextMenu:
                if (isMessageContextMenuHandler(entry.instance)) {
                    this.addUnique(
                        this.messageHandlers,
                        entry.instance,
                        "Message context menu command",
                    );
                } else {
                    this.errors.push(
                        describeIncompleteHandler(
                            entry.file,
                            "MessageContextMenu",
                        ),
                    );
                }

                return;

            default:
                throw new TypeError(
                    `ContextMenuRouter does not take ${InteractionKind[entry.kind]} handlers.`,
                );
        }
    }

    addLegacy(entry: LegacyHandlerEntry): void {
        const { contextMenu } = this.client.interactions;

        switch (entry.kind) {
            case InteractionKind.UserContextMenu:
                contextMenu.user.set(entry.module.config.name, entry.module);

                return;

            case InteractionKind.MessageContextMenu:
                contextMenu.message.set(entry.module.config.name, entry.module);

                return;

            default:
                throw new TypeError(
                    `ContextMenuRouter does not take legacy ${InteractionKind[entry.kind]} handlers.`,
                );
        }
    }

    resolve(interaction: BaseInteraction): ResolvedTarget | undefined {
        if (interaction.isUserContextMenuCommand()) {
            const name = interaction.commandName;
            const handler = this.userHandlers.get(name);

            if (handler) {
                return {
                    kind: InteractionKind.UserContextMenu,
                    logName: name,
                    ...mergeMeta([handler.meta]),
                    run: async (context) => {
                        await handler.run(
                            narrowContext(context, narrowToUserContextMenu),
                        );
                    },
                };
            }

            const legacy = this.client.interactions.contextMenu.user.get(name);

            return legacy
                ? {
                      kind: InteractionKind.UserContextMenu,
                      logName: name,
                      ...mergeMeta([legacy.config]),
                      run: async ({ interaction }) => {
                          await legacy.run(
                              this.client,
                              narrowToUserContextMenu(interaction),
                          );
                      },
                  }
                : undefined;
        }

        if (interaction.isMessageContextMenuCommand()) {
            const name = interaction.commandName;
            const handler = this.messageHandlers.get(name);

            if (handler) {
                return {
                    kind: InteractionKind.MessageContextMenu,
                    logName: name,
                    ...mergeMeta([handler.meta]),
                    run: async (context) => {
                        await handler.run(
                            narrowContext(context, narrowToMessageContextMenu),
                        );
                    },
                };
            }

            const legacy =
                this.client.interactions.contextMenu.message.get(name);

            return legacy
                ? {
                      kind: InteractionKind.MessageContextMenu,
                      logName: name,
                      ...mergeMeta([legacy.config]),
                      run: async ({ interaction }) => {
                          await legacy.run(
                              this.client,
                              narrowToMessageContextMenu(interaction),
                          );
                      },
                  }
                : undefined;
        }

        return undefined;
    }

    getApplicationCommandJSON(
        name: string,
        type: ApplicationCommandType,
    ): RESTPostAPIApplicationCommandsJSONBody | undefined {
        let handler:
            | IUserContextMenuInteractionHandler
            | IMessageContextMenuInteractionHandler
            | undefined;

        switch (type) {
            case ApplicationCommandType.User:
                handler = this.userHandlers.get(name);
                break;

            case ApplicationCommandType.Message:
                handler = this.messageHandlers.get(name);
                break;

            default:
                return undefined;
        }

        if (!handler) {
            return undefined;
        }

        const json = handler.data.toJSON();

        return {
            ...json,
            contexts: json.contexts ?? defaultContexts,
            integration_types:
                json.integration_types ?? defaultIntegrationTypes,
        };
    }

    *validate(): Generator<string> {
        const { contextMenu } = this.client.interactions;

        yield* this.errors;

        yield* this.validateHandlers(
            "User",
            ApplicationCommandType.User,
            this.userHandlers,
            contextMenu.user,
        );

        yield* this.validateHandlers(
            "Message",
            ApplicationCommandType.Message,
            this.messageHandlers,
            contextMenu.message,
        );
    }

    private addUnique<
        T extends
            | IUserContextMenuInteractionHandler
            | IMessageContextMenuInteractionHandler,
    >(map: Map<string, T>, handler: T, description: string): void {
        const { name } = handler.data;

        if (map.has(name)) {
            this.errors.push(`${description} "${name}" is registered twice.`);

            return;
        }

        map.set(name, handler);
    }

    private *validateHandlers(
        typeName: "User" | "Message",
        expectedType: ApplicationCommandType,
        handlers: Map<
            string,
            | IUserContextMenuInteractionHandler
            | IMessageContextMenuInteractionHandler
        >,
        legacy: Collection<string, unknown>,
    ): Generator<string> {
        for (const [name, handler] of handlers) {
            if (legacy.has(name)) {
                yield describeDuplicate(
                    `${typeName} context menu command`,
                    name,
                );
            }

            try {
                const { type } = handler.data.toJSON();

                if (type !== expectedType) {
                    yield `${typeName} context menu command "${name}" is built as a ${ApplicationCommandType[type]} command.`;
                }
            } catch (error) {
                yield `${typeName} context menu command "${name}" has an invalid definition: ${describeError(error)}`;
            }
        }
    }
}
