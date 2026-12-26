import type { ISupportTicketGuidePresenter } from "@discord/tickets/ISupportTicketGuidePresenter";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake support ticket guide presenter whose methods are all mocks.
 *
 * By default every page is empty. The defaults survive `mockReset`.
 *
 * @returns The fake presenter.
 */
export function createFakeSupportTicketGuidePresenter(): Mocked<ISupportTicketGuidePresenter> {
    return {
        buildPage: vi.fn(() => ({ embeds: [], components: [] })),
    };
}
