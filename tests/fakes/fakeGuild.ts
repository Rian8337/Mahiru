import {
    Collection,
    type Guild,
    type GuildFeature,
    type Role,
} from "discord.js";
import type { Snowflake } from "discord.js";
import { vi } from "vitest";
import { createFakeRole } from "./fakeRole";

export interface FakeGuildOptions {
    readonly id?: Snowflake;
    readonly features?: readonly GuildFeature[];
    readonly emojis?: readonly {
        readonly id: Snowflake;
        readonly name: string;
    }[];

    /**
     * The roles that `roles.fetch` finds by id. Defaults to none.
     */
    readonly roles?: readonly Role[];

    /**
     * The role that boosters of the guild get. Defaults to none.
     */
    readonly premiumSubscriberRole?: Role | null;

    /**
     * The role that `roles.create` resolves to. Defaults to a fake role.
     */
    readonly createdRole?: Role;
}

/**
 * Creates a fake guild with an id, features, emojis and roles.
 *
 * `roles.create`, `roles.fetch` and `emojis.fetch` are mocks. `roles.fetch`
 * resolves to `null` for an unknown role, and `emojis.fetch` rejects for an
 * unknown emoji, as discord.js does. The defaults survive `mockReset`.
 *
 * @param options Overrides for the defaults.
 * @returns The fake guild, typed as a discord.js `Guild`.
 */
export function createFakeGuild({
    id = "guild",
    features = [],
    emojis = [],
    roles = [],
    premiumSubscriberRole = null,
    createdRole = createFakeRole({ id: "created-role" }),
}: FakeGuildOptions = {}): Guild {
    const emojiCache = new Collection(emojis.map((emoji) => [emoji.id, emoji]));
    const roleCache = new Collection(roles.map((role) => [role.id, role]));

    const members = {
        id,
        features: [...features],
        emojis: {
            cache: emojiCache,
            fetch: vi.fn(async (emojiId: Snowflake) => {
                const emoji = emojiCache.get(emojiId);

                if (!emoji) {
                    throw new Error(`Unknown emoji "${emojiId}"`);
                }

                return emoji;
            }),
        },
        roles: {
            premiumSubscriberRole,
            cache: roleCache,
            fetch: vi.fn(
                async (roleId: Snowflake) => roleCache.get(roleId) ?? null,
            ),
            create: vi.fn(async (_options?: unknown) => createdRole),
        },
    };

    // The members are only those handlers read, so the fake is not a full `Guild`.
    return members as unknown as Guild;
}
