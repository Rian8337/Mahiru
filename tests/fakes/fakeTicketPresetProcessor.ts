import type { ITicketPresetProcessor } from "@discord/tickets/presets/ITicketPresetProcessor";
import { ModalBuilder } from "discord.js";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake ticket preset processor whose methods are all mocks.
 *
 * By default it builds an empty modal and every submission gets a ticket
 * without assignees. The defaults survive `mockReset`.
 *
 * @param presetId The ID of the preset that it processes. Defaults to 1.
 * @returns The fake processor.
 */
export function createFakeTicketPresetProcessor(
    presetId = 1,
): Mocked<ITicketPresetProcessor> {
    return {
        presetId,
        buildModal: vi.fn(() => new ModalBuilder()),
        processSubmission: vi.fn(async () => ({
            ticket: {
                title: "Prepared title",
                description: "Prepared description",
                assigneeIds: [],
            },
        })),
    };
}
