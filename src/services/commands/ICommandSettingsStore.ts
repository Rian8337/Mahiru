import type { Snowflake } from "discord.js";

/**
 * Answers which commands are disabled or limited by cooldowns.
 *
 * Cooldowns are the stored values: `-1` means the command is disabled, and
 * `undefined` means nothing is set.
 */
export interface ICommandSettingsStore {
    /**
     * The global cooldown for all commands, in seconds.
     */
    readonly globalCooldown: number;

    /**
     * Gets the cooldown of a command that applies everywhere.
     *
     * @param commandName The name of the command.
     * @returns The cooldown, or `undefined` if none is set.
     */
    getGlobalCommandCooldown(commandName: string): number | undefined;

    /**
     * Gets the cooldown of a command in a guild.
     *
     * @param guildId The ID of the guild.
     * @param commandName The name of the command.
     * @returns The cooldown, or `undefined` if none is set.
     */
    getGuildCommandCooldown(
        guildId: Snowflake,
        commandName: string,
    ): number | undefined;

    /**
     * Gets the cooldown of a command in a channel.
     *
     * @param channelId The ID of the channel.
     * @param commandName The name of the command.
     * @returns The cooldown, or `undefined` if none is set.
     */
    getChannelCommandCooldown(
        channelId: Snowflake,
        commandName: string,
    ): number | undefined;

    /**
     * Checks whether a command is enabled globally, in a guild and in a channel.
     *
     * @param commandName The name of the command.
     * @param guildId The ID of the guild the command is used in, or `null` outside a guild.
     * @param channelId The ID of the channel the command is used in.
     * @returns Whether the command is enabled.
     */
    isCommandEnabled(
        commandName: string,
        guildId: Snowflake | null,
        channelId: Snowflake | null,
    ): boolean;
}
