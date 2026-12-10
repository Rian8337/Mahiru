import type { DatabaseBoosterRole } from "@structures/database/aliceDb/DatabaseBoosterRole";
import type { Snowflake } from "discord.js";

/**
 * Stores the booster roles that users have claimed.
 */
export interface IBoosterRoleRepository {
    /**
     * Finds the booster role that a user has claimed.
     *
     * @param discordId The Discord ID of the user.
     * @returns The booster role, or `null` if the user has not claimed one.
     */
    findByDiscordId(discordId: Snowflake): Promise<DatabaseBoosterRole | null>;

    /**
     * Counts the claimed booster roles.
     *
     * @returns The number of claimed booster roles.
     */
    countRoles(): Promise<number>;

    /**
     * Stores a claimed booster role.
     *
     * @param role The booster role to store.
     */
    insertRole(role: DatabaseBoosterRole): Promise<void>;

    /**
     * Deletes the booster role that a user has claimed.
     *
     * Does nothing if the user has not claimed one.
     *
     * @param discordId The Discord ID of the user.
     */
    deleteByDiscordId(discordId: Snowflake): Promise<void>;
}
