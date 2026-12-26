import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { ISupportTicketPolicy } from "./ISupportTicketPolicy";

const reopenPeriodMs = 7 * 24 * 60 * 60 * 1000;

/**
 * An `ISupportTicketPolicy` that allows reopening a ticket for seven days.
 */
@Injectable(dependencyTokens.supportTicketPolicy)
export class SupportTicketPolicy implements ISupportTicketPolicy {
    canReopen({ closedAt }: DatabaseSupportTicket): boolean {
        return (
            closedAt !== undefined &&
            Date.now() - closedAt.getTime() <= reopenPeriodMs
        );
    }
}
