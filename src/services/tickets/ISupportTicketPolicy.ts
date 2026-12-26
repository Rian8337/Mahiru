import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";

/**
 * The rules of support tickets that both their logic and their presentation need.
 */
export interface ISupportTicketPolicy {
    /**
     * Checks whether a closed ticket can still be reopened.
     *
     * @param ticket The ticket.
     * @returns Whether the ticket was closed at most seven days ago.
     */
    canReopen(ticket: DatabaseSupportTicket): boolean;
}
