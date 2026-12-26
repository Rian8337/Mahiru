import type { ISupportTicketThreadGateway } from "@discord/tickets/ISupportTicketThreadGateway";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake support ticket thread gateway whose methods are all mocks.
 *
 * By default every thread and message exists and every step succeeds. A new
 * ticket is in the thread `"newThread"` of the channel `"channel"`, and a moved
 * ticket in the thread `"movedThread"` of the channel that it is moved to. The
 * defaults survive `mockReset`.
 *
 * @returns The fake gateway.
 */
export function createFakeSupportTicketThreadGateway(): Mocked<ISupportTicketThreadGateway> {
    return {
        openThread: vi.fn(async () => ({
            guildChannelId: "channel",
            threadChannelId: "newThread",
            controlPanelMessageId: "newPanel",
            trackingMessageId: "newTracking",
        })),
        publishTicket: vi.fn(async () => undefined),
        discardMessages: vi.fn(async () => undefined),
        hasUserThread: vi.fn(async () => true),
        hasStaffThread: vi.fn(async () => true),
        updateMessages: vi.fn(async () => true),
        closeThreads: vi.fn(async () => undefined),
        reopenThreads: vi.fn(async () => undefined),
        createMovedThread: vi.fn(async (_ticket, channel) => ({
            guildChannelId: channel.id,
            threadChannelId: "movedThread",
            controlPanelMessageId: "movedPanel",
        })),
        discardMovedThread: vi.fn(async () => undefined),
        retireThread: vi.fn(async () => undefined),
    };
}
