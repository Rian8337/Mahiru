import type { Role, Snowflake } from "discord.js";

export interface FakeRoleOptions {
    readonly id?: Snowflake;
    readonly name?: string;
}

/**
 * Creates a fake role with the members handlers commonly read.
 *
 * @param options Overrides for the defaults.
 * @returns The fake role, typed as a discord.js `Role`.
 */
export function createFakeRole({
    id = "role",
    name = "role name",
}: FakeRoleOptions = {}): Role {
    const members = {
        id,
        name,
        toString: () => `<@&${id}>`,
    };

    // The members are only those handlers read, so the fake is not a full `Role`.
    return members as unknown as Role;
}
