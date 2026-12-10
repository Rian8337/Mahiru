import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import { vi, type Mocked } from "vitest";
import { createFakeSuccessResult } from "./fakeOperationResult";

/**
 * Creates a fake support ticket service whose methods are all mocks.
 *
 * By default a ticket is created successfully. The defaults survive
 * `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeSupportTicketService(): Mocked<ISupportTicketService> {
    return {
        create: vi.fn(async () => createFakeSuccessResult()),
    };
}
