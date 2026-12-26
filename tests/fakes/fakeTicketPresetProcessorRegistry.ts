import type { ITicketPresetProcessorRegistry } from "@discord/tickets/presets/ITicketPresetProcessorRegistry";
import { vi, type Mocked } from "vitest";
import { createFakeTicketPresetProcessor } from "./fakeTicketPresetProcessor";

/**
 * Creates a fake ticket preset processor registry whose methods are all mocks.
 *
 * By default every preset has the same fake processor. The defaults survive
 * `mockReset`.
 *
 * @returns The fake registry.
 */
export function createFakeTicketPresetProcessorRegistry(): Mocked<ITicketPresetProcessorRegistry> {
    const processor = createFakeTicketPresetProcessor();

    return {
        getProcessor: vi.fn(() => processor),
    };
}
