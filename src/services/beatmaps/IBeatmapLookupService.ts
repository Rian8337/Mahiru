import type { Message } from "discord.js";

/**
 * Finds beatmaps that Discord messages refer to.
 */
export interface IBeatmapLookupService {
    /**
     * Gets the ID of the beatmap that a message refers to.
     *
     * @param message The message to look in.
     * @returns The beatmap ID, or `null` if the message does not refer to a beatmap.
     */
    getBeatmapIdFromMessage(message: Message): number | null;

    /**
     * Gets the hash of a beatmap.
     *
     * @param beatmapId The ID of the beatmap.
     * @returns The MD5 hash of the beatmap, or `null` if the beatmap cannot be found.
     */
    getBeatmapHash(beatmapId: number): Promise<string | null>;
}
