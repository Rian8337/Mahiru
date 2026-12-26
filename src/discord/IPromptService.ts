import type { Language } from "@localization/base/Language";
import type {
    ChannelSelectMenuInteraction,
    ChannelType,
    InteractionReplyOptions,
    RepliableInteraction,
    SelectMenuComponentOptionData,
    Snowflake,
    StringSelectMenuInteraction,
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

    /**
     * Asks users to pick a channel with a select menu.
     *
     * @param interaction The interaction to reply to with the prompt.
     * @param options The options of the prompt message.
     * @param channelTypes The types of channels that can be picked.
     * @param allowedUserIds The IDs of the users who may answer.
     * @param durationSeconds How long to wait for an answer, in seconds.
     * @returns The selection, which the caller has to acknowledge, or `null` if nobody answered in time.
     */
    askForChannel(
        interaction: RepliableInteraction,
        options: InteractionReplyOptions,
        channelTypes: ChannelType[],
        allowedUserIds: Snowflake[],
        durationSeconds: number,
    ): Promise<ChannelSelectMenuInteraction | null>;

    /**
     * Asks users to pick one of a list of choices with a select menu. More than
     * 25 choices are split into pages.
     *
     * @param interaction The interaction to reply to with the prompt.
     * @param options The options of the prompt message.
     * @param choices The choices that can be picked.
     * @param allowedUserIds The IDs of the users who may answer.
     * @param durationSeconds How long to wait for an answer, in seconds.
     * @returns The selection, which the caller has to acknowledge, or `null` if nobody answered in time.
     */
    askForString(
        interaction: RepliableInteraction,
        options: InteractionReplyOptions,
        choices: SelectMenuComponentOptionData[],
        allowedUserIds: Snowflake[],
        durationSeconds: number,
    ): Promise<StringSelectMenuInteraction | null>;

    /**
     * Replies with the first page of a list and, if it has more than one page,
     * buttons that switch between the pages.
     *
     * @param interaction The interaction to reply to.
     * @param allowedUserIds The IDs of the users who may switch pages.
     * @param pageCount The number of pages.
     * @param durationSeconds How long the buttons work, in seconds.
     * @param renderPage Builds the content of a page. Pages start at 1.
     */
    showPages(
        interaction: RepliableInteraction,
        allowedUserIds: Snowflake[],
        pageCount: number,
        durationSeconds: number,
        renderPage: (
            page: number,
        ) => Pick<InteractionReplyOptions, "content" | "embeds">,
    ): Promise<void>;
}
