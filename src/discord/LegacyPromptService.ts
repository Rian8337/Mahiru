import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { SelectMenuCreator } from "@utils/creators/SelectMenuCreator";
import {
    isJSONEncodable,
    type ChannelSelectMenuInteraction,
    type ChannelType,
    type InteractionReplyOptions,
    type RepliableInteraction,
    type SelectMenuComponentOptionData,
    type Snowflake,
    type StringSelectMenuInteraction,
} from "discord.js";
import type { IPromptService } from "./IPromptService";

// Delegates to `MessageButtonCreator` and `SelectMenuCreator` as-is. Collector
// ownership and early-exit disposal (design spec §5.11) arrive when the
// collector logic is ported in a later phase.
@Injectable(dependencyTokens.promptService)
export class LegacyPromptService implements IPromptService {
    askForConfirmation(
        interaction: RepliableInteraction,
        options: InteractionReplyOptions,
        allowedUserIds: Snowflake[],
        durationSeconds: number,
        language: Language,
    ): Promise<boolean> {
        return MessageButtonCreator.createConfirmation(
            interaction,
            options,
            allowedUserIds,
            durationSeconds,
            language,
        );
    }

    askForChannel(
        interaction: RepliableInteraction,
        options: InteractionReplyOptions,
        channelTypes: ChannelType[],
        allowedUserIds: Snowflake[],
        durationSeconds: number,
    ): Promise<ChannelSelectMenuInteraction | null> {
        return SelectMenuCreator.createChannelSelectMenu(
            interaction,
            options,
            channelTypes,
            allowedUserIds,
            durationSeconds,
        );
    }

    askForString(
        interaction: RepliableInteraction,
        options: InteractionReplyOptions,
        choices: SelectMenuComponentOptionData[],
        allowedUserIds: Snowflake[],
        durationSeconds: number,
    ): Promise<StringSelectMenuInteraction | null> {
        return SelectMenuCreator.createStringSelectMenu(
            interaction,
            options,
            choices,
            allowedUserIds,
            durationSeconds,
        );
    }

    // The creator keeps its button row in `options`, so a page is assigned onto
    // them and never replaces them.
    async showPages(
        interaction: RepliableInteraction,
        allowedUserIds: Snowflake[],
        pageCount: number,
        durationSeconds: number,
        renderPage: (
            page: number,
        ) => Pick<InteractionReplyOptions, "content" | "embeds">,
    ): Promise<void> {
        await MessageButtonCreator.createLimitedButtonBasedPaging(
            interaction,
            {},
            allowedUserIds,
            1,
            pageCount,
            durationSeconds,
            async (options, page) => {
                const rendered = renderPage(page);

                Object.assign(options, rendered);

                // The creator empties the fields of the embeds that it was
                // given, so it gets copies and a page can be shown again.
                if (rendered.embeds) {
                    options.embeds = rendered.embeds.map((embed) =>
                        structuredClone(
                            isJSONEncodable(embed) ? embed.toJSON() : embed,
                        ),
                    );
                }
            },
        );
    }
}
