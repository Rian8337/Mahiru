import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";

/**
 * Creates the data of a support ticket.
 *
 * By default it is the open ticket `1` of the user `"author"`, in the thread
 * channel `"thread"`.
 *
 * @param overrides Fields that differ from the defaults.
 * @returns A new ticket.
 */
export function createFakeSupportTicket(
    overrides: Partial<DatabaseSupportTicket> = {},
): DatabaseSupportTicket {
    return {
        id: 1,
        authorId: "author",
        threadChannelId: "thread",
        guildChannelId: "channel",
        controlPanelMessageId: "panel",
        trackingMessageId: "tracking",
        title: "Broken",
        description: "It does not work",
        status: SupportTicketStatus.open,
        assigneeIds: [],
        createdAt: new Date(0),
        ...overrides,
    };
}
