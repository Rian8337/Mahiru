import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { BeatmapManager } from "@utils/managers/BeatmapManager";
import type { Message } from "discord.js";
import type { IBeatmapLookupService } from "./IBeatmapLookupService";

// A transitional adapter over `BeatmapManager`, which will be replaced once
// beatmap retrieval moves out of the legacy manager.
@Injectable(dependencyTokens.beatmapLookupService)
export class LegacyBeatmapLookupService implements IBeatmapLookupService {
    getBeatmapIdFromMessage(message: Message): number | null {
        return BeatmapManager.getBeatmapIDFromMessage(message);
    }

    async getBeatmapHash(beatmapId: number): Promise<string | null> {
        const beatmap = await BeatmapManager.getBeatmap(beatmapId, {
            checkFile: false,
        });

        return beatmap?.hash ?? null;
    }
}
