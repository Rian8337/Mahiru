import type { ISupportTicketPresetRepository } from "@repositories/ISupportTicketPresetRepository";
import { vi, type Mocked } from "vitest";
import { createFakeSupportTicketPreset } from "./fakeSupportTicketPreset";

/**
 * Creates a fake support ticket preset repository whose methods are all mocks.
 *
 * By default every find resolves to a preset, the list to one preset and the
 * search to its name. The defaults survive `mockReset`.
 *
 * @returns The fake repository.
 */
export function createFakeSupportTicketPresetRepository(): Mocked<ISupportTicketPresetRepository> {
    return {
        findById: vi.fn(async () => createFakeSupportTicketPreset()),
        findByName: vi.fn(async () => createFakeSupportTicketPreset()),
        listPresets: vi.fn(async () => [createFakeSupportTicketPreset()]),
        searchNames: vi.fn(async () => ["Account Rebind"]),
    };
}
