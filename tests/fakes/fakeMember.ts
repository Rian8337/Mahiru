import {
    Collection,
    PermissionsBitField,
    type GuildMember,
    type PermissionResolvable,
    type Role,
    type Snowflake,
    type User,
} from "discord.js";
import { createFakeUser } from "./fakeUser";

export interface FakeMemberOptions {
    readonly user?: User;
    readonly guildId?: Snowflake;
    readonly displayName?: string;
    readonly roles?: Collection<Snowflake, Role>;
    readonly permissions?: PermissionResolvable;
}

/**
 * Creates a fake guild member with the members handlers commonly read.
 *
 * @param options Overrides for the defaults.
 * @returns The fake member, typed as a discord.js `GuildMember`.
 */
export function createFakeMember({
    user = createFakeUser(),
    guildId = "guild",
    displayName = user.username,
    roles = new Collection(),
    permissions = 0n,
}: FakeMemberOptions = {}): GuildMember {
    const members = {
        id: user.id,
        user,
        displayName,
        displayColor: 0,
        premiumSince: null,
        guild: { id: guildId },
        roles: { cache: roles },
        permissions: new PermissionsBitField(permissions),
        toString: () => user.toString(),
    };

    // The members are only those handlers read, so the fake is not a full `GuildMember`.
    return members as unknown as GuildMember;
}
