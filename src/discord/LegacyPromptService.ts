import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import type {
    InteractionReplyOptions,
    RepliableInteraction,
    Snowflake,
} from "discord.js";
import type { IPromptService } from "./IPromptService";

// Delegates to `MessageButtonCreator` as-is. Collector ownership and early-exit
// disposal (design spec §5.11) arrive when the collector logic is ported in a
// later phase.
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
}
