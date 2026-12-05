import type { Language } from "@localization/base/Language";
import type { ChannelType, Locale, Snowflake } from "discord.js";

/**
 * The parts of an interaction that language resolution reads.
 *
 * Any discord.js interaction satisfies it, and so does a plain object.
 */
export interface LocaleInteraction {
    /**
     * The locale of the user who triggered the interaction, as reported by Discord.
     */
    readonly locale: Locale;

    readonly user: { readonly id: Snowflake };

    /**
     * The channel the interaction happened in, or `null` if it is not cached or
     * unavailable.
     */
    readonly channel: {
        readonly type: ChannelType;
        readonly parentId?: Snowflake | null;
        isThread(): boolean;
    } | null;

    readonly channelId: Snowflake | null;
    readonly guildId: Snowflake | null;
}

/**
 * Resolves the language to reply to an interaction in.
 */
export interface ILocaleService {
    /**
     * Gets the language to reply to an interaction in.
     *
     * In a DM, a language Discord reports for the user's locale wins, then the
     * language the user has chosen. Elsewhere, the language chosen for the
     * channel (the parent channel in a thread) wins, then the one chosen for
     * the guild. The language is English when none applies.
     *
     * @param interaction The interaction.
     * @returns The language to use.
     */
    getLanguageForInteraction(interaction: LocaleInteraction): Language;
}
