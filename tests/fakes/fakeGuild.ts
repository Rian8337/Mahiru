import { Collection, type Guild, type GuildFeature } from "discord.js";
import type { Snowflake } from "discord.js";

export interface FakeGuildOptions {
    readonly id?: Snowflake;
    readonly features?: readonly GuildFeature[];
    readonly emojis?: readonly {
        readonly id: Snowflake;
        readonly name: string;
    }[];
}

/**
 * Creates a fake guild with an id, features and an emoji cache.
 *
 * @param options Overrides for the defaults.
 * @returns The fake guild, typed as a discord.js `Guild`.
 */
export function createFakeGuild({
    id = "guild",
    features = [],
    emojis = [],
}: FakeGuildOptions = {}): Guild {
    const members = {
        id,
        features: [...features],
        emojis: {
            cache: new Collection(emojis.map((emoji) => [emoji.id, emoji])),
        },
    };

    // The members are only those handlers read, so the fake is not a full `Guild`.
    return members as unknown as Guild;
}
