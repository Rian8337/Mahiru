import type { Bot } from "@core/Bot";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { BaseInteraction } from "discord.js";
import { inject } from "@dependencies/inject";
import type { IModalSubmitInteractionHandler } from "../handlers";
import { InteractionKind } from "../InteractionKind";
import type { ResolvedTarget } from "../ResolvedTarget";
import { resolveCustomIdRoute } from "../routing";
import type { ClassHandlerEntry, LegacyHandlerEntry } from "./HandlerEntry";
import type { IInteractionRouter, ITargetResolver } from "./IInteractionRouter";
import {
    describeDuplicate,
    describeIncompleteHandler,
    hasMembers,
    mergeMeta,
    narrowContext,
    narrowToModalSubmit,
} from "./routerSupport";

function isModalSubmitHandler(
    value: unknown,
): value is IModalSubmitInteractionHandler {
    return hasMembers(value, ["meta"], ["run"]);
}

/**
 * The router of modal submissions.
 */
@MultiInjectable(dependencyTokens.interactionRouter)
export class ModalSubmitRouter implements IInteractionRouter, ITargetResolver {
    readonly kinds = [InteractionKind.ModalSubmit];

    private readonly handlers = new Map<
        string,
        IModalSubmitInteractionHandler
    >();

    private readonly errors: string[] = [];

    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
    ) {}

    canRoute(interaction: BaseInteraction): boolean {
        return interaction.isModalSubmit();
    }

    addHandler(entry: ClassHandlerEntry): void {
        if (entry.kind !== InteractionKind.ModalSubmit) {
            throw new TypeError(
                `ModalSubmitRouter does not take ${InteractionKind[entry.kind]} handlers.`,
            );
        }

        if (!isModalSubmitHandler(entry.instance)) {
            this.errors.push(
                describeIncompleteHandler(entry.file, "Modal submission"),
            );

            return;
        }

        if (this.handlers.has(entry.name)) {
            this.errors.push(
                `Modal submission "${entry.name}" is registered twice.`,
            );

            return;
        }

        this.handlers.set(entry.name, entry.instance);
    }

    addLegacy(entry: LegacyHandlerEntry): void {
        if (entry.kind !== InteractionKind.ModalSubmit) {
            throw new TypeError(
                `ModalSubmitRouter does not take legacy ${InteractionKind[entry.kind]} handlers.`,
            );
        }

        this.client.interactions.modalSubmit.set(entry.name, entry.module);
    }

    resolve(interaction: BaseInteraction): ResolvedTarget | undefined {
        if (!interaction.isModalSubmit()) {
            return undefined;
        }

        const route = resolveCustomIdRoute(interaction.customId);
        const handler = this.handlers.get(route);

        if (handler) {
            return {
                kind: InteractionKind.ModalSubmit,
                logName: route,
                ...mergeMeta([handler.meta]),
                run: async (context) => {
                    await handler.run(
                        narrowContext(context, narrowToModalSubmit),
                    );
                },
            };
        }

        const legacy = this.client.interactions.modalSubmit.get(route);

        if (!legacy) {
            return undefined;
        }

        return {
            kind: InteractionKind.ModalSubmit,
            logName: route,
            ...mergeMeta(legacy.config ? [legacy.config] : []),
            run: async ({ interaction }) => {
                await legacy.run(this.client, narrowToModalSubmit(interaction));
            },
        };
    }

    *validate(): Generator<string> {
        yield* this.errors;

        for (const name of this.handlers.keys()) {
            if (this.client.interactions.modalSubmit.has(name)) {
                yield describeDuplicate("Modal submission", name);
            }
        }
    }
}
