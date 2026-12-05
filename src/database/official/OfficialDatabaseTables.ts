import { Config } from "@core/Config";
/**
 * Available table names in the game's database.
 */
export enum OfficialDatabaseTables {
    user = "user",
    score = "score",
    archivedScore = "score_archived",
    bestScore = "score_best",
    archivedBestScore = "score_best_archived",
    bannedScore = "score_banned",
    bestBannedScore = "score_best_banned",
    beatmapDifficulty = "beatmap_difficulty",
}

/**
 * Constructs the table name in the game's database.
 *
 * @param table The table name.
 * @returns The constructed table name.
 */
export function constructOfficialDatabaseTable(
    table: OfficialDatabaseTables,
): string {
    return `${Config.env.OFFICIAL_DB_PREFIX}${table}`;
}
