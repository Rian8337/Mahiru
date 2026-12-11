import type { RepliableInteraction } from "discord.js";

/**
 * Shows beatmap leaderboards to users.
 */
export interface IBeatmapLeaderboardPresenter {
    /**
     * Replies to an interaction with the first page of a beatmap's leaderboard.
     *
     * @param interaction The interaction to reply to.
     * @param hash The MD5 hash of the beatmap.
     */
    showLeaderboard(
        interaction: RepliableInteraction,
        hash: string,
    ): Promise<void>;
}
