import { LegacySupportTicketPresetService } from "@services/tickets/LegacySupportTicketPresetService";
import {
    createFakeChatInput,
    createFakeSupportTicketPreset,
} from "@test/fakes";
import { AccountRebindTicketPresetProcessor } from "@utils/ticket/presets/AccountRebindTicketPresetProcessor";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("LegacySupportTicketPresetService", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts the preset through its legacy processor", async () => {
        const process = vi
            .spyOn(AccountRebindTicketPresetProcessor.prototype, "process")
            .mockResolvedValue(undefined);
        const interaction = createFakeChatInput({ commandName: "ticket" });
        const preset = createFakeSupportTicketPreset();

        await new LegacySupportTicketPresetService().startPreset(
            interaction,
            preset,
        );

        expect(process).toHaveBeenCalledExactlyOnceWith(interaction, preset);
    });

    it("rejects for a preset without a processor", async () => {
        const interaction = createFakeChatInput({ commandName: "ticket" });

        await expect(
            new LegacySupportTicketPresetService().startPreset(
                interaction,
                createFakeSupportTicketPreset({ id: 99 }),
            ),
        ).rejects.toThrow(
            "Unable to determine a processor for this ticket preset.",
        );
    });
});
