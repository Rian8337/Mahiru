import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import { ChannelType, Locale } from "discord.js";
import { inject } from "@dependencies/inject";
import type { ILocalePreferences } from "./ILocalePreferences";
import type { ILocaleService, LocaleInteraction } from "./ILocaleService";

/**
 * An `ILocaleService` that reads chosen languages from an `ILocalePreferences`.
 */
@Injectable(dependencyTokens.localeService)
export class LocaleService implements ILocaleService {
    constructor(
        @inject(dependencyTokens.localePreferences)
        private readonly preferences: ILocalePreferences,
    ) {}

    getLanguageForInteraction(interaction: LocaleInteraction): Language {
        const { channel } = interaction;

        // Only a channel that is known to be a DM counts as one. A missing
        // channel falls through to the guild lookup, which then finds nothing.
        if (channel?.type === ChannelType.DM) {
            return (
                this.getDiscordLanguage(interaction.locale) ??
                this.preferences.getUserLanguage(interaction.user.id) ??
                "en"
            );
        }

        const channelId = channel?.isThread()
            ? channel.parentId
            : interaction.channelId;

        const { guildId } = interaction;

        return (
            (channelId
                ? this.preferences.getChannelLanguage(channelId)
                : undefined) ??
            (guildId
                ? this.preferences.getGuildLanguage(guildId)
                : undefined) ??
            "en"
        );
    }

    private getDiscordLanguage(locale: Locale): Language | undefined {
        switch (locale) {
            case Locale.Korean:
                return "kr";
            case Locale.SpanishES:
                return "es";
            case Locale.Indonesian:
                return "id";
            default:
                return undefined;
        }
    }
}
