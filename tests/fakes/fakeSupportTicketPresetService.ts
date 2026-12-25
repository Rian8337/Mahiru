import type { ISupportTicketPresetService } from "@services/tickets/ISupportTicketPresetService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake support ticket preset service whose methods are all mocks.
 *
 * By default every preset starts. The defaults survive `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeSupportTicketPresetService(): Mocked<ISupportTicketPresetService> {
    return {
        startPreset: vi.fn(async () => undefined),
    };
}
