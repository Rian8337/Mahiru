import type { ITicketPresetProcessor } from "./ITicketPresetProcessor";

/**
 * Finds the processors of ticket presets.
 */
export interface ITicketPresetProcessorRegistry {
    /**
     * Gets the processor of a preset.
     *
     * @param presetId The ID of the preset.
     * @returns The processor.
     * @throws When the preset has no processor.
     */
    getProcessor(presetId: number): ITicketPresetProcessor;
}
