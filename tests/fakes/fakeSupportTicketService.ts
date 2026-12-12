import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import { vi, type Mocked } from "vitest";
import { createFakeSuccessResult } from "./fakeOperationResult";
import { createFakeSupportTicket } from "./fakeSupportTicket";

/**
 * Creates a fake support ticket service whose methods are all mocks.
 *
 * By default every lookup finds a ticket, every user can modify it and every
 * operation succeeds. The defaults survive `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeSupportTicketService(): Mocked<ISupportTicketService> {
    return {
        create: vi.fn(async () => createFakeSuccessResult()),
        findByThreadChannel: vi.fn(async () => createFakeSupportTicket()),
        assign: vi.fn(async () => createFakeSuccessResult()),
        unassign: vi.fn(async () => createFakeSuccessResult()),
        close: vi.fn(async () => createFakeSuccessResult()),
        reopen: vi.fn(async () => createFakeSuccessResult()),
        canModify: vi.fn(() => true),
        edit: vi.fn(async () => createFakeSuccessResult()),
        move: vi.fn(async () => ({
            result: createFakeSuccessResult(),
            threadChannelId: "new-thread",
        })),
    };
}
