import type { IBeatmapLeaderboardPresenter } from "@discord/beatmaps/IBeatmapLeaderboardPresenter";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake beatmap leaderboard presenter whose methods are all mocks.
 *
 * By default showing a leaderboard succeeds. The defaults survive `mockReset`.
 *
 * @returns The fake presenter.
 */
export function createFakeBeatmapLeaderboardPresenter(): Mocked<IBeatmapLeaderboardPresenter> {
    return {
        showLeaderboard: vi.fn(async () => undefined),
    };
}
