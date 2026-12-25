import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { ScoreDisplayHelper } from "@utils/helpers/ScoreDisplayHelper";
import type { RepliableInteraction } from "discord.js";
import type { IBeatmapLeaderboardPresenter } from "./IBeatmapLeaderboardPresenter";

// A transitional adapter over `ScoreDisplayHelper.showBeatmapLeaderboard`,
// which will be replaced once leaderboard display moves out of the helper.
@Injectable(dependencyTokens.beatmapLeaderboardPresenter)
export class LegacyBeatmapLeaderboardPresenter implements IBeatmapLeaderboardPresenter {
    showLeaderboard(
        interaction: RepliableInteraction,
        hash: string,
    ): Promise<void> {
        return ScoreDisplayHelper.showBeatmapLeaderboard(
            interaction,
            hash,
            1,
            undefined,
            false,
        );
    }
}
