import type { Language } from "@localization/base/Language";
import type { Snowflake } from "discord.js";

/**
 * Looks up the languages that channels, guilds and users have chosen.
 *
 * Each lookup returns `undefined` when nothing has been chosen for the ID.
 */
export interface ILocalePreferences {
    /**
     * Gets the language chosen for a channel.
     *
     * @param id The ID of the channel.
     * @returns The chosen language, or `undefined` if there is none.
     */
    getChannelLanguage(id: Snowflake): Language | undefined;

    /**
     * Gets the language chosen for a guild.
     *
     * @param id The ID of the guild.
     * @returns The chosen language, or `undefined` if there is none.
     */
    getGuildLanguage(id: Snowflake): Language | undefined;

    /**
     * Gets the language chosen by a user.
     *
     * @param id The ID of the user.
     * @returns The chosen language, or `undefined` if there is none.
     */
    getUserLanguage(id: Snowflake): Language | undefined;
}
