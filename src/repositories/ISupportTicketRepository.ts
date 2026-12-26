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
 * Identifies one ticket. Both fields are needed, because ticket numbers are
 * only unique per author.
 */
export type TicketKey = Pick<DatabaseSupportTicket, "authorId" | "id">;

/**
 * Where a ticket is held.
 */
export type TicketLocation = Pick<
    DatabaseSupportTicket,
    "guildChannelId" | "threadChannelId" | "controlPanelMessageId"
>;

/**
 * Reads and writes support tickets.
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

    /**
     * Gets the number of a user's next ticket.
     *
     * @param authorId The Discord ID of the user.
     * @returns One more than the number of tickets that the user has.
     */
    getNextTicketId(authorId: Snowflake): Promise<number>;

    /**
     * Saves a new ticket.
     *
     * @param ticket The ticket.
     * @returns Whether the ticket was saved.
     */
    insertTicket(ticket: DatabaseSupportTicket): Promise<boolean>;

    /**
     * Marks a ticket as closed.
     *
     * @param key The ticket.
     * @param closedAt When the ticket was closed.
     * @returns Whether the change was saved, which it is not if there is no
     * such ticket.
     */
    markClosed(key: TicketKey, closedAt: Date): Promise<boolean>;

    /**
     * Marks a ticket as open, and removes its close date.
     *
     * @param key The ticket.
     * @returns Whether the change was saved, which it is not if there is no
     * such ticket.
     */
    markOpen(key: TicketKey): Promise<boolean>;

    /**
     * Changes the title and description of a ticket.
     *
     * @param key The ticket.
     * @param title The new title.
     * @param description The new description.
     * @returns Whether the change was saved, which it is not if there is no
     * such ticket.
     */
    updateDetails(
        key: TicketKey,
        title: string,
        description: string,
    ): Promise<boolean>;

    /**
     * Changes where a ticket is held.
     *
     * @param key The ticket.
     * @param location The new location.
     * @returns Whether the change was saved, which it is not if there is no
     * such ticket.
     */
    updateLocation(key: TicketKey, location: TicketLocation): Promise<boolean>;

    /**
     * Assigns a user to a ticket. A user who is already assigned is not added
     * again.
     *
     * @param key The ticket.
     * @param userId The Discord ID of the user.
     * @returns Whether the change was saved, which it is not if there is no
     * such ticket.
     */
    addAssignee(key: TicketKey, userId: Snowflake): Promise<boolean>;

    /**
     * Unassigns a user from a ticket.
     *
     * @param key The ticket.
     * @param userId The Discord ID of the user.
     * @returns Whether the change was saved, which it is not if there is no
     * such ticket.
     */
    removeAssignee(key: TicketKey, userId: Snowflake): Promise<boolean>;
}
