import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { SelectMenuCreator } from "@utils/creators/SelectMenuCreator";
import type {
    ChannelSelectMenuInteraction,
    ChannelType,
    InteractionReplyOptions,
    RepliableInteraction,
    Snowflake,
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
}
