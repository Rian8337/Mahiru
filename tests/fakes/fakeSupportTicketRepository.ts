import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import { vi, type Mocked } from "vitest";
import { createFakeSupportTicket } from "./fakeSupportTicket";

/**
 * Creates a fake support ticket repository whose methods are all mocks.
 *
 * By default every find resolves to a ticket and every list to one ticket. The
 * defaults survive `mockReset`.
 *
 * @returns The fake repository.
 */
export function createFakeSupportTicketRepository(): Mocked<ISupportTicketRepository> {
    return {
        findByThreadChannel: vi.fn(async () => createFakeSupportTicket()),
        findByAuthor: vi.fn(async () => createFakeSupportTicket()),
        listByAuthor: vi.fn(async () => [createFakeSupportTicket()]),
        listByAssignee: vi.fn(async () => [createFakeSupportTicket()]),
    };
}
