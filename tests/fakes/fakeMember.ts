import {
    Collection,
    type APIInteractionGuildMember,
    PermissionsBitField,
    type GuildMember,
    type PermissionResolvable,
    type Role,
    type Snowflake,
    type User,
} from "discord.js";
import { vi } from "vitest";
import { createFakeUser } from "./fakeUser";

export interface FakeMemberOptions {
    readonly user?: User;
    readonly guildId?: Snowflake;
    readonly displayName?: string;
    readonly displayColor?: number;
    readonly roles?: Collection<Snowflake, Role>;

    /**
     * When the member started boosting the guild, or `null` if they do not.
     */
    readonly premiumSince?: Date | null;
    readonly permissions?: PermissionResolvable;
}

/**
 * Creates a fake guild member with the members handlers commonly read.
 *
 * `roles.add` is a mock that resolves to the member. The default survives
 * `mockReset`.
 *
 * @param options Overrides for the defaults.
 * @returns The fake member, typed as a discord.js `GuildMember`.
 */
export function createFakeMember({
    user = createFakeUser(),
    guildId = "guild",
    displayName = user.username,
    displayColor = 0,
    roles = new Collection(),
    premiumSince = null,
    permissions = 0n,
}: FakeMemberOptions = {}): GuildMember {
    const members = {
        id: user.id,
        user,
        displayName,
        displayColor,
        premiumSince,
        guild: { id: guildId },
        roles: {
            cache: roles,
            add: vi.fn(async (_role?: unknown, _reason?: unknown) => members),
        },
        permissions: new PermissionsBitField(permissions),
        toString: () => user.toString(),
    };

    // The members are only those handlers read, so the fake is not a full `GuildMember`.
    return members as unknown as GuildMember;
}

/**
 * Creates the raw member that Discord sends for a guild the bot has not cached.
 *
 * Unlike a `GuildMember`, it has no `displayColor` or other getters.
 *
 * @param user The user the member belongs to.
 * @returns The raw member.
 */
export function createFakeApiMember(
    user: User = createFakeUser(),
): APIInteractionGuildMember {
    return {
        user: {
            id: user.id,
            username: user.username,
            discriminator: "0",
            global_name: null,
            avatar: null,
        },
        roles: [],
        joined_at: "2020-01-01T00:00:00.000Z",
        deaf: false,
        mute: false,
        flags: 0,
        permissions: "0",
    };
}
