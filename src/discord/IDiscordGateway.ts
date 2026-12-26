import type { Snowflake } from "discord.js";

/**
 * Gives access to the Discord connection.
 */
export interface IDiscordGateway {
    /**
     * Gets the websocket ping to Discord.
     *
     * @returns The ping in milliseconds, always non-negative.
     */
    getWebSocketPing(): number;

    /**
     * Reports an error to the Discord client's error handling.
     *
     * Values that are not an `Error` are converted to one.
     *
     * @param error The error to report.
     */
    reportError(error: unknown): void;

    /**
     * Gets the members who have a role.
     *
     * @param guildId The ID of the guild that has the role.
     * @param roleId The ID of the role.
     * @returns The IDs of the members, and none if the role does not exist or
     * cannot be fetched.
     * @throws When the guild cannot be fetched.
     */
    getRoleMemberIds(
        guildId: Snowflake,
        roleId: Snowflake,
    ): Promise<Snowflake[]>;
}
