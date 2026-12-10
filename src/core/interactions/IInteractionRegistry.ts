import type { Bot } from "@core/Bot";
import type {
    ApplicationCommandType,
    AutocompleteInteraction,
    BaseInteraction,
    RESTPostAPIApplicationCommandsJSONBody,
} from "discord.js";
import type { ResolvedTarget } from "./ResolvedTarget";
import type { InteractionHandlerContext } from "./InteractionHandlerContext";
import type {
    ClassHandlerEntry,
    LegacyHandlerEntry,
} from "./routers/HandlerEntry";

/**
 * Looks up the handlers of every interaction the bot has.
 */
export interface IInteractionLookup {
    /**
     * Finds the handler that runs an interaction.
     *
     * @param interaction A chat input command, context menu command, button press or modal submission.
     * @returns The target, or `undefined` if no handler is registered for the interaction or the interaction is of another kind.
     */
    resolve(interaction: BaseInteraction): ResolvedTarget | undefined;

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

    /**
     * Gets what to send to Discord to deploy a command.
     *
     * The data includes the default member permissions that the command's
     * `permissions` imply, and the default contexts and integration types.
     *
     * @param name The name of the command.
     * @param type The type of the command.
     * @returns The data, or `undefined` if no class-based handler defines such a command.
     */
    getApplicationCommandJSON(
        name: string,
        type: ApplicationCommandType,
    ): RESTPostAPIApplicationCommandsJSONBody | undefined;
}

/**
 * Takes in the handlers of every interaction the bot has, as they are found.
 */
export interface IInteractionRegistration {
    /**
     * Adds a class-based handler.
     *
     * @param entry The handler and where it belongs.
     * @throws If the kind of the handler is not one that the bot has.
     */
    addHandler(entry: ClassHandlerEntry): void;

    /**
     * Adds a legacy module.
     *
     * @param entry The module and where it belongs.
     * @throws If the kind of the module is not one that the bot has.
     */
    addLegacy(entry: LegacyHandlerEntry): void;

    /**
     * Records a mistake that was found while handlers were being found, so that
     * `validate` reports it.
     *
     * @param message A description of the mistake.
     */
    recordLoadError(message: string): void;
}

/**
 * Holds the handlers of every interaction the bot has: they are added as they
 * are found, then checked, and then looked up.
 */
export interface IInteractionRegistry
    extends IInteractionLookup, IInteractionRegistration {
    /**
     * Checks the registered handlers for mistakes.
     *
     * @returns A description of each mistake, which is empty if there are none.
     */
    validate(): string[];

    /**
     * Makes class-based chat input commands visible to the code that reads
     * chat input commands from the bot, such as the help command.
     *
     * @param client The bot to add the commands to.
     */
    projectIntoLegacy(client: Bot): void;
}
