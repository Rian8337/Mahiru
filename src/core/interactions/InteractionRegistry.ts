import type { Bot } from "@core/Bot";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type {
    ApplicationCommandType,
    AutocompleteInteraction,
    BaseInteraction,
    RESTPostAPIApplicationCommandsJSONBody,
} from "discord.js";
import { injectAll } from "@dependencies/inject";
import type { IInteractionRegistry } from "./IInteractionRegistry";
import type { InteractionHandlerContext } from "./InteractionHandlerContext";
import { InteractionKind } from "./InteractionKind";
import type { ResolvedTarget } from "./ResolvedTarget";
import type {
    ClassHandlerEntry,
    LegacyHandlerEntry,
} from "./routers/HandlerEntry";
import {
    isApplicationCommandSource,
    isAutocompleteResolver,
    isLegacyProjector,
    isPeerValidator,
    isTargetResolver,
    type IInteractionRouter,
} from "./routers/IInteractionRouter";

/**
 * The registry of every interaction handler of the bot.
 *
 * It holds no handlers itself. Each handler is kept by the router of its kind,
 * and the registry combines the routers.
 */
@Injectable(dependencyTokens.interactionRegistry)
export class InteractionRegistry implements IInteractionRegistry {
    private readonly loadErrors: string[] = [];

    constructor(
        @injectAll(dependencyTokens.interactionRouter)
        private readonly routers: IInteractionRouter[],
    ) {}

    addHandler(entry: ClassHandlerEntry): void {
        this.getRouterOfKind(entry.kind).addHandler(entry);
    }

    addLegacy(entry: LegacyHandlerEntry): void {
        this.getRouterOfKind(entry.kind).addLegacy(entry);
    }

    recordLoadError(message: string): void {
        this.loadErrors.push(message);
    }

    resolve(interaction: BaseInteraction): ResolvedTarget | undefined {
        const router = this.routers.find(
            (candidate) =>
                isTargetResolver(candidate) && candidate.canRoute(interaction),
        );

        return isTargetResolver(router)
            ? router.resolve(interaction)
            : undefined;
    }

    resolveAutocomplete(
        interaction: AutocompleteInteraction,
    ):
        | ((
              context: InteractionHandlerContext<AutocompleteInteraction>,
          ) => Promise<void>)
        | undefined {
        const router = this.routers.find(
            (candidate) =>
                isAutocompleteResolver(candidate) &&
                candidate.canRoute(interaction),
        );

        return isAutocompleteResolver(router)
            ? router.resolveAutocomplete(interaction)
            : undefined;
    }

    getApplicationCommandJSON(
        name: string,
        type: ApplicationCommandType,
    ): RESTPostAPIApplicationCommandsJSONBody | undefined {
        for (const router of this.routers) {
            if (!isApplicationCommandSource(router)) {
                continue;
            }

            const json = router.getApplicationCommandJSON(name, type);

            if (json) {
                return json;
            }
        }

        return undefined;
    }

    validate(): string[] {
        // Startup needs every mistake at once, to print them and abort.
        return Array.from(this.validateAll());
    }

    projectIntoLegacy(client: Bot): void {
        for (const router of this.routers) {
            if (isLegacyProjector(router)) {
                router.projectIntoLegacy(client);
            }
        }
    }

    private *validateAll(): Generator<string> {
        yield* this.loadErrors;

        for (const router of this.routers) {
            yield* router.validate();
        }

        for (const router of this.routers) {
            if (isPeerValidator(router)) {
                yield* router.validateAgainst(this.routers);
            }
        }
    }

    private getRouterOfKind(kind: InteractionKind): IInteractionRouter {
        const router = this.routers.find((candidate) =>
            candidate.kinds.includes(kind),
        );

        if (!router) {
            throw new Error(
                `No interaction router takes handlers of kind ${InteractionKind[kind]}.`,
            );
        }

        return router;
    }
}
