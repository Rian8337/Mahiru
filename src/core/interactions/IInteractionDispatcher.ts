import type { BaseInteraction } from "discord.js";

/**
 * Handles every interaction that Discord sends to the bot.
 */
export interface IInteractionDispatcher {
    /**
     * Handles an interaction: finds its handler and runs it, replying to the
     * user when the interaction is turned away or the handler fails.
     *
     * Interactions that the bot does not handle, such as select menus, are
     * ignored. Any error that occurs is reported to the Discord client's error
     * handling.
     *
     * @param interaction The interaction.
     * @returns A promise that resolves once the interaction was handled. It never rejects.
     */
    dispatch(interaction: BaseInteraction): Promise<void>;
}
