import type { ISupportTicketPolicy } from "@services/tickets/ISupportTicketPolicy";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake support ticket policy whose methods are all mocks.
 *
 * By default every ticket can be reopened. The default survives `mockReset`.
 *
 * @returns The fake policy.
 */
export function createFakeSupportTicketPolicy(): Mocked<ISupportTicketPolicy> {
    return {
        canReopen: vi.fn(() => true),
    };
}
