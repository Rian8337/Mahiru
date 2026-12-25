import { SupportTicketPreset } from "@database/utils/aliceDb/SupportTicketPreset";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ModalRepliableInteraction } from "@discord/ModalRepliableInteraction";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";
import type { ISupportTicketPresetService } from "./ISupportTicketPresetService";

// A transitional adapter over the legacy preset processors, which will be
// replaced once the processors become injectable classes.
@Injectable(dependencyTokens.supportTicketPresetService)
export class LegacySupportTicketPresetService implements ISupportTicketPresetService {
    // `async`, so that an unknown preset rejects instead of throwing.
    async startPreset(
        interaction: ModalRepliableInteraction,
        preset: DatabaseSupportTicketPreset,
    ): Promise<void> {
        await SupportTicketPreset.createProcessor(preset.id).process(
            interaction,
            preset,
        );
    }
}
