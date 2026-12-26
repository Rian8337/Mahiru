import type { Bot } from "@core/Bot";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { BaseInteraction } from "discord.js";
import { inject } from "@dependencies/inject";
import type { IButtonInteractionHandler } from "../handlers";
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
    narrowToButton,
} from "./routerSupport";

function isButtonHandler(value: unknown): value is IButtonInteractionHandler {
    return hasMembers(value, ["meta"], ["run"]);
}

/**
 * The router of button presses.
 */
@MultiInjectable(dependencyTokens.interactionRouter)
export class ButtonRouter implements IInteractionRouter, ITargetResolver {
    readonly kinds = [InteractionKind.Button];

    private readonly handlers = new Map<string, IButtonInteractionHandler>();

    private readonly errors: string[] = [];

    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
    ) {}

    canRoute(interaction: BaseInteraction): boolean {
        return interaction.isButton();
    }

    addHandler(entry: ClassHandlerEntry): void {
        if (entry.kind !== InteractionKind.Button) {
            throw new TypeError(
                `ButtonRouter does not take ${InteractionKind[entry.kind]} handlers.`,
            );
        }

        if (!isButtonHandler(entry.instance)) {
            this.errors.push(describeIncompleteHandler(entry.file, "Button"));

            return;
        }

        if (this.handlers.has(entry.name)) {
            this.errors.push(`Button "${entry.name}" is registered twice.`);

            return;
        }

        this.handlers.set(entry.name, entry.instance);
    }

    addLegacy(entry: LegacyHandlerEntry): void {
        if (entry.kind !== InteractionKind.Button) {
            throw new TypeError(
                `ButtonRouter does not take legacy ${InteractionKind[entry.kind]} handlers.`,
            );
        }

        this.client.interactions.button.set(entry.name, entry.module);
    }

    resolve(interaction: BaseInteraction): ResolvedTarget | undefined {
        if (!interaction.isButton()) {
            return undefined;
        }

        const route = resolveCustomIdRoute(interaction.customId);
        const handler = this.handlers.get(route);

        if (handler) {
            return {
                kind: InteractionKind.Button,
                logName: route,
                ...mergeMeta([handler.meta]),
                run: async (context) => {
                    await handler.run(narrowContext(context, narrowToButton));
                },
            };
        }

        const legacy = this.client.interactions.button.get(route);

        if (!legacy) {
            return undefined;
        }

        return {
            kind: InteractionKind.Button,
            logName: route,
            ...mergeMeta(legacy.config ? [legacy.config] : []),
            run: async ({ interaction }) => {
                await legacy.run(this.client, narrowToButton(interaction));
            },
        };
    }

    *validate(): Generator<string> {
        yield* this.errors;

        for (const name of this.handlers.keys()) {
            if (this.client.interactions.button.has(name)) {
                yield describeDuplicate("Button", name);
            }
        }
    }
}
