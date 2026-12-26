import type { OfficialDatabaseUser } from "@database/official/schema/OfficialDatabaseUser";

/**
 * Creates the row of an osu!droid user, with only the given columns.
 *
 * @param columns The columns of the row.
 * @returns The row, typed as a whole row.
 */
export function createFakeOfficialUser(
    columns: Partial<OfficialDatabaseUser>,
): OfficialDatabaseUser {
    // A query returns only the columns that it asked for, so the row is not a
    // whole one.
    return columns as OfficialDatabaseUser;
}
