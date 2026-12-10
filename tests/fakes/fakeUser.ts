import type { Snowflake, User } from "discord.js";

export interface FakeUserOptions {
    readonly id?: Snowflake;
    readonly username?: string;
    readonly bot?: boolean;
}

/**
 * Creates a fake user with the members handlers commonly read.
 *
 * @param options Overrides for the defaults.
 * @returns The fake user, typed as a discord.js `User`.
 */
export function createFakeUser({
    id = "user",
    username = "username",
    bot = false,
}: FakeUserOptions = {}): User {
    const members = {
        id,
        username,
        tag: username,
        bot,
        avatarURL: () => `https://cdn.discordapp.com/avatars/${id}.png`,
        displayAvatarURL: () => `https://cdn.discordapp.com/avatars/${id}.png`,
        toString: () => `<@${id}>`,
    };

    // The members are only those handlers read, so the fake is not a full `User`.
    return members as unknown as User;
}
