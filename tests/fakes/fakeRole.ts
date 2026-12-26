import {
    Collection,
    type GuildMember,
    type Role,
    type Snowflake,
} from "discord.js";
import { vi } from "vitest";

export interface FakeRoleOptions {
    readonly id?: Snowflake;
    readonly name?: string;
    readonly position?: number;

    /**
     * The members who have the role. Defaults to none.
     */
    readonly members?: readonly GuildMember[];
}

/**
 * Creates a fake role with the members handlers commonly read.
 *
 * `setName`, `setColors`, `setIcon` and `delete` are mocks that resolve to the
 * role itself. The defaults survive `mockReset`.
 *
 * @param options Overrides for the defaults.
 * @returns The fake role, typed as a discord.js `Role`.
 */
export function createFakeRole({
    id = "role",
    name = "role name",
    position = 0,
    members: roleMembers = [],
}: FakeRoleOptions = {}): Role {
    const members = {
        id,
        members: new Collection(
            roleMembers.map((member) => [member.id, member]),
        ),
        name,
        position,
        setName: vi.fn(async (_name?: unknown, _reason?: unknown) => members),
        setColors: vi.fn(
            async (_colors?: unknown, _reason?: unknown) => members,
        ),
        setIcon: vi.fn(async (_icon?: unknown, _reason?: unknown) => members),
        delete: vi.fn(async (_reason?: unknown) => members),
        toString: () => `<@&${id}>`,
    };

    // The members are only those handlers read, so the fake is not a full `Role`.
    return members as unknown as Role;
}
