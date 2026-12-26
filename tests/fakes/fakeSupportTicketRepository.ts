import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import { vi, type Mocked } from "vitest";
import { createFakeSupportTicket } from "./fakeSupportTicket";

/**
 * Creates a fake support ticket repository whose methods are all mocks.
 *
 * By default every find resolves to a ticket, every list to one ticket, the
 * next ticket number is 1 and every write is saved. The defaults survive
 * `mockReset`.
 *
 * @returns The fake repository.
 */
export function createFakeSupportTicketRepository(): Mocked<ISupportTicketRepository> {
    return {
        findByThreadChannel: vi.fn(async () => createFakeSupportTicket()),
        findByAuthor: vi.fn(async () => createFakeSupportTicket()),
        listByAuthor: vi.fn(async () => [createFakeSupportTicket()]),
        listByAssignee: vi.fn(async () => [createFakeSupportTicket()]),
        getNextTicketId: vi.fn(async () => 1),
        insertTicket: vi.fn(async () => true),
        markClosed: vi.fn(async () => true),
        markOpen: vi.fn(async () => true),
        updateDetails: vi.fn(async () => true),
        updateLocation: vi.fn(async () => true),
        addAssignee: vi.fn(async () => true),
        removeAssignee: vi.fn(async () => true),
    };
}
