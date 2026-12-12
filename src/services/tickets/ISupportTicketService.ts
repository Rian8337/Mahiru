import type { Language } from "@localization/base/Language";
import type { OperationResult } from "@structures/core/OperationResult";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { Snowflake } from "discord.js";

/**
 * Creates and manages support tickets.
 */
export interface ISupportTicketService {
    /**
     * Creates a support ticket.
     *
     * @param authorId The Discord ID of the user who opens the ticket.
     * @param title The title of the ticket.
     * @param description The description of the ticket.
     * @param language The language to create the ticket in.
     * @returns The result of the creation, with the reason if it failed.
     */
    create(
        authorId: Snowflake,
        title: string,
        description: string,
        language: Language,
    ): Promise<OperationResult>;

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
     * Assigns a user to a ticket.
     *
     * @param ticket The ticket.
     * @param userId The Discord ID of the user.
     * @returns The result of the assignment, with the reason if it failed.
     */
    assign(
        ticket: DatabaseSupportTicket,
        userId: Snowflake,
    ): Promise<OperationResult>;

    /**
     * Unassigns a user from a ticket.
     *
     * @param ticket The ticket.
     * @param userId The Discord ID of the user.
     * @returns The result of the unassignment, with the reason if it failed.
     */
    unassign(
        ticket: DatabaseSupportTicket,
        userId: Snowflake,
    ): Promise<OperationResult>;

    /**
     * Closes a ticket.
     *
     * @param ticket The ticket.
     * @param language The language of the user who closes it.
     * @returns The result of the closure, with the reason if it failed.
     */
    close(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<OperationResult>;

    /**
     * Reopens a closed ticket.
     *
     * @param ticket The ticket.
     * @param language The language of the user who reopens it.
     * @returns The result of the reopening, with the reason if it failed.
     */
    reopen(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<OperationResult>;

    /**
     * Checks whether a user can change a ticket.
     *
     * @param ticket The ticket.
     * @param userId The Discord ID of the user.
     * @returns Whether the user can change the ticket.
     */
    canModify(ticket: DatabaseSupportTicket, userId: Snowflake): boolean;

    /**
     * Changes the title and description of an open ticket.
     *
     * @param ticket The ticket.
     * @param title The new title.
     * @param description The new description.
     * @param language The language of the user who edits it.
     * @returns The result of the edit, with the reason if it failed.
     */
    edit(
        ticket: DatabaseSupportTicket,
        title: string,
        description: string,
        language: Language,
    ): Promise<OperationResult>;
}
