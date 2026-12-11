import type { IBeatmapLookupService } from "@services/beatmaps/IBeatmapLookupService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake beatmap lookup service whose methods are all mocks.
 *
 * By default no message refers to a beatmap and no beatmap can be found. The
 * defaults survive `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeBeatmapLookupService(): Mocked<IBeatmapLookupService> {
    return {
        getBeatmapIdFromMessage: vi.fn(() => null),
        getBeatmapHash: vi.fn(async () => null),
    };
}
