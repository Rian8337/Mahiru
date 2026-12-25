import type { ModalRepliableInteraction } from "@discord/ModalRepliableInteraction";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";

/**
 * Runs support ticket presets.
 */
export interface ISupportTicketPresetService {
    /**
     * Starts a preset for a user, which responds to the interaction.
     *
     * @param interaction The interaction of the user who picked the preset.
     * @param preset The preset.
     * @throws If nothing handles the preset.
     */
    startPreset(
        interaction: ModalRepliableInteraction,
        preset: DatabaseSupportTicketPreset,
    ): Promise<void>;
}
