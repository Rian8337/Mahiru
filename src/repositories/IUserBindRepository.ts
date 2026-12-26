import type { Snowflake } from "discord.js";

/**
 * Reads which Discord accounts osu!droid accounts are bound to.
 */
export interface IUserBindRepository {
    /**
     * Finds the Discord account that an osu!droid account is bound to.
     *
     * @param uid The UID of the osu!droid account.
     * @returns The ID of the Discord user, or `null` if the account is not bound.
     */
    findDiscordIdByUid(uid: number): Promise<Snowflake | null>;
}
