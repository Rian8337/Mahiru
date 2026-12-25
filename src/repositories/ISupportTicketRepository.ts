import type { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { Nullish } from "@structures/utils/Nullish";
import type { Snowflake } from "discord.js";

/**
 * Narrows down a list of tickets. A property that is missing
 * filters nothing.
 */
export interface TicketFilter {
    /**
     * The Discord ID of the user who opened the ticket.
     */
    readonly authorId?: Nullish<Snowflake>;

    /**
     * The status of the ticket.
     */
    readonly status?: Nullish<SupportTicketStatus>;
}

/**
 * Reads support tickets.
 */
export interface ISupportTicketRepository {
    /**
     * Finds the ticket that is in a thread channel.
     *
     * @param threadChannelId The ID of the thread channel.
     * @returns The ticket, or `null` if the channel holds none.
     */
    findByThreadChannel(
        threadChannelId: Snowflake,
    ): Promise<DatabaseSupportTicket | null>;

    /**
     * Finds a ticket of a user by its number.
     *
     * Ticket numbers are only unique per author.
     *
     * @param authorId The Discord ID of the user who opened the ticket.
     * @param ticketId The number of the ticket.
     * @returns The ticket, or `null` if the user has no such ticket.
     */
    findByAuthor(
        authorId: Snowflake,
        ticketId: number,
    ): Promise<DatabaseSupportTicket | null>;

    /**
     * Lists the tickets that a user opened.
     *
     * @param authorId The Discord ID of the user.
     * @param status The status of the tickets. If missing, every status is listed.
     * @returns The tickets, newest first.
     */
    listByAuthor(
        authorId: Snowflake,
        status?: Nullish<SupportTicketStatus>,
    ): Promise<DatabaseSupportTicket[]>;

    /**
     * Lists the tickets that a user is assigned to.
     *
     * @param assigneeId The Discord ID of the user.
     * @param filter The author and status of the tickets.
     * @returns The tickets, newest first.
     */
    listByAssignee(
        assigneeId: Snowflake,
        filter?: TicketFilter,
    ): Promise<DatabaseSupportTicket[]>;
}
