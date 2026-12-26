import type { IAccountRebindService } from "@services/tickets/IAccountRebindService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake account rebind service whose methods are all mocks.
 *
 * By default every request gets a ticket without assignees. The defaults
 * survive `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeAccountRebindService(): Mocked<IAccountRebindService> {
    return {
        prepareTicket: vi.fn(async () => ({
            ticket: {
                title: "Prepared title",
                description: "Prepared description",
                assigneeIds: [],
            },
        })),
    };
}
