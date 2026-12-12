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
}
