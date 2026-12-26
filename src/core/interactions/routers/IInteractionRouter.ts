import type { Bot } from "@core/Bot";
import type {
    ApplicationCommandType,
    AutocompleteInteraction,
    BaseInteraction,
    RESTPostAPIApplicationCommandsJSONBody,
} from "discord.js";
import type { InteractionKind } from "../InteractionKind";
import type { InteractionHandlerContext } from "../InteractionHandlerContext";
import type { ResolvedTarget } from "../ResolvedTarget";
import type { ClassHandlerEntry, LegacyHandlerEntry } from "./HandlerEntry";

// Maintainers: each kind of interaction is handled by one router class, so
// that a new kind of Discord interaction is added without touching the others.
// To add one: add a member to `InteractionKind`, add its decorator in
// `decorators.ts`, add its entry shapes to `HandlerEntry.ts`, write a router
// class that implements `IInteractionRouter` (and `ITargetResolver` or
// `IAutocompleteResolver`, plus the capabilities it needs) and is decorated
// with `@MultiInjectable(dependencyTokens.interactionRouter)`, export it from
// `routers/index.ts`, and map its folder to its kind in `InteractionLoader`.
// The registry finds routers through the multi-registered token, so it needs
// no change.
/**
 * Holds the handlers of one kind of interaction, both class-based and legacy.
 */
export interface IInteractionRouter {
    /**
     * The kinds of handler that this router takes through `addHandler` and `addLegacy`.
     */
    readonly kinds: readonly InteractionKind[];

    /**
     * Checks whether an interaction is of the kind that this router handles.
     *
     * @param interaction The interaction.
     * @returns Whether the interaction is of this router's kind.
     */
    canRoute(interaction: BaseInteraction): boolean;

    /**
     * Checks the handlers for mistakes.
     *
     * @returns A description of each mistake, lazily. It yields nothing if there are none.
     */
    validate(): Iterable<string>;

    /**
     * Adds a class-based handler.
     *
     * A handler that lacks the members of its interface is not added, and is
     * reported by `validate`.
     *
     * @param entry The handler and where it belongs.
     * @throws If the entry is not of a kind in `kinds`.
     */
    addHandler(entry: ClassHandlerEntry): void;

    /**
     * Adds a legacy module.
     *
     * @param entry The module and where it belongs.
     * @throws If the entry is not of a kind in `kinds`.
     */
    addLegacy(entry: LegacyHandlerEntry): void;
}

/**
 * A router that finds the handler that runs an interaction.
 */
export interface ITargetResolver {
    /**
     * Finds the handler that runs an interaction.
     *
     * @param interaction An interaction that `canRoute` accepts.
     * @returns The target, or `undefined` if no handler is registered for the interaction.
     */
    resolve(interaction: BaseInteraction): ResolvedTarget | undefined;
}

/**
 * A router that finds the handler that answers an autocomplete interaction.
 */
export interface IAutocompleteResolver {
    /**
     * Finds the handler that answers an autocomplete interaction.
     *
     * @param interaction The autocomplete interaction.
     * @returns The handler, or `undefined` if no handler is registered for the interaction.
     */
    resolveAutocomplete(
        interaction: AutocompleteInteraction,
    ):
        | ((
              context: InteractionHandlerContext<AutocompleteInteraction>,
          ) => Promise<void>)
        | undefined;
}

/**
 * A router whose handlers define application commands that can be deployed.
 */
export interface IApplicationCommandSource {
    /**
     * Gets what to send to Discord to deploy a command.
     *
     * The data includes the default member permissions that the command's
     * `permissions` imply, and the default contexts and integration types.
     *
     * @param name The name of the command.
     * @param type The type of the command.
     * @returns The data, or `undefined` if this router has no such command.
     */
    getApplicationCommandJSON(
        name: string,
        type: ApplicationCommandType,
    ): RESTPostAPIApplicationCommandsJSONBody | undefined;
}

/**
 * A router that can make its class-based handlers visible to the code that
 * reads handlers from the bot's legacy collections.
 */
export interface ILegacyProjector {
    /**
     * Adds descriptors of the class-based handlers to the bot's legacy collections.
     *
     * @param client The bot to add the descriptors to.
     */
    projectIntoLegacy(client: Bot): void;
}

/**
 * Whether a command tree is made of legacy handlers or class-based ones.
 */
export type CommandTreeModel = "legacy" | "classBased";

/**
 * A router that knows how the autocomplete tree of each command is built.
 */
export interface IAutocompleteTreeSource {
    /**
     * Gets the model of the autocomplete tree of each command.
     *
     * @returns The model, by command name.
     */
    getAutocompleteTrees(): ReadonlyMap<string, CommandTreeModel>;
}

/**
 * A router that checks its handlers against the other routers' handlers.
 */
export interface IPeerValidator {
    /**
     * Checks the handlers for mistakes that involve other routers' handlers.
     *
     * @param peers The routers to check against.
     * @returns A description of each mistake, lazily. It yields nothing if there are none.
     */
    validateAgainst(peers: readonly IInteractionRouter[]): Iterable<string>;
}

function hasFunction(value: unknown, name: string): boolean {
    return (
        typeof value === "object" &&
        value !== null &&
        name in value &&
        typeof Reflect.get(value, name) === "function"
    );
}

/**
 * Checks whether a router can find the handler that runs an interaction.
 *
 * @param router The router.
 * @returns Whether the router is an `ITargetResolver`.
 */
export function isTargetResolver(router: unknown): router is ITargetResolver {
    return hasFunction(router, "resolve");
}

/**
 * Checks whether a router can find the handler that answers an autocomplete interaction.
 *
 * @param router The router.
 * @returns Whether the router is an `IAutocompleteResolver`.
 */
export function isAutocompleteResolver(
    router: unknown,
): router is IAutocompleteResolver {
    return hasFunction(router, "resolveAutocomplete");
}

/**
 * Checks whether a router defines application commands.
 *
 * @param router The router.
 * @returns Whether the router is an `IApplicationCommandSource`.
 */
export function isApplicationCommandSource(
    router: unknown,
): router is IApplicationCommandSource {
    return hasFunction(router, "getApplicationCommandJSON");
}

/**
 * Checks whether a router can project its handlers into the bot's legacy collections.
 *
 * @param router The router.
 * @returns Whether the router is an `ILegacyProjector`.
 */
export function isLegacyProjector(router: unknown): router is ILegacyProjector {
    return hasFunction(router, "projectIntoLegacy");
}

/**
 * Checks whether a router knows the autocomplete tree of each command.
 *
 * @param router The router.
 * @returns Whether the router is an `IAutocompleteTreeSource`.
 */
export function isAutocompleteTreeSource(
    router: unknown,
): router is IAutocompleteTreeSource {
    return hasFunction(router, "getAutocompleteTrees");
}

/**
 * Checks whether a router checks its handlers against other routers' handlers.
 *
 * @param router The router.
 * @returns Whether the router is an `IPeerValidator`.
 */
export function isPeerValidator(router: unknown): router is IPeerValidator {
    return hasFunction(router, "validateAgainst");
}
