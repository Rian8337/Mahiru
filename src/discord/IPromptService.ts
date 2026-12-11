import type { Language } from "@localization/base/Language";
import type {
    InteractionReplyOptions,
    RepliableInteraction,
    Snowflake,
} from "discord.js";

/**
 * Asks users questions through interactions.
 */
export interface IPromptService {
    /**
     * Asks users to confirm an action with a Yes and a No button.
     *
     * @param interaction The interaction to reply to with the prompt.
     * @param options The options of the prompt message.
     * @param allowedUserIds The IDs of the users who may answer.
     * @param durationSeconds How long to wait for an answer, in seconds.
     * @param language The locale of the user who started the prompt.
     * @returns Whether an allowed user confirmed. `false` if a user declined or nobody answered in time.
     */
    askForConfirmation(
        interaction: RepliableInteraction,
        options: InteractionReplyOptions,
        allowedUserIds: Snowflake[],
        durationSeconds: number,
        language: Language,
    ): Promise<boolean>;
}
