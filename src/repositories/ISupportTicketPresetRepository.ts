import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";

/**
 * Reads support ticket presets.
 */
export interface ISupportTicketPresetRepository {
    /**
     * Finds a preset by its ID.
     *
     * @param id The ID of the preset.
     * @returns The preset, or `null` if there is none with that ID.
     */
    findById(id: number): Promise<DatabaseSupportTicketPreset | null>;

    /**
     * Finds a preset by its name.
     *
     * @param name The name of the preset.
     * @returns The preset, or `null` if there is none with that name.
     */
    findByName(name: string): Promise<DatabaseSupportTicketPreset | null>;

    /**
     * Lists every preset.
     *
     * @returns The presets.
     */
    listPresets(): Promise<DatabaseSupportTicketPreset[]>;

    /**
     * Searches the names of presets.
     *
     * @param pattern A regular expression, matched without regard to case.
     * @returns At most 25 matching names, and none if the pattern is invalid.
     */
    searchNames(pattern: string): Promise<string[]>;
}
