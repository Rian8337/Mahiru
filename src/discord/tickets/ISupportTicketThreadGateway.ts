import type { Language } from "@localization/base/Language";
import type { TicketLocation } from "@repositories/ISupportTicketRepository";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { ForumChannel, Snowflake, TextChannel } from "discord.js";

/**
 * The thread and messages of a new ticket.
 */
export type NewTicketMessages = TicketLocation &
    Pick<DatabaseSupportTicket, "trackingMessageId">;

/**
 * The threads and messages of support tickets on Discord.
 *
 * Discord archives inactive threads by itself and rejects changes in them, so
 * an archived thread is unarchived before it is changed.
 */
export interface ISupportTicketThreadGateway {
    /**
     * Creates the thread of a new ticket, with a waiting message in it and one
     * for the staff who track tickets.
     *
     * @param authorId The Discord ID of the user who opens the ticket.
     * @param ticketId The number of the ticket.
     * @param language The language of the user.
     * @returns The thread and messages, or `null` if a ticket channel is
     * missing or is not a text channel.
     */
    openThread(
        authorId: Snowflake,
        ticketId: number,
        language: Language,
    ): Promise<NewTicketMessages | null>;

    /**
     * Shows a new ticket in the messages of `openThread`, starts the staff
     * discussion thread and adds the author to their thread.
     *
     * @param ticket The ticket.
     * @param language The language of the user.
     * @throws If the thread or a message is missing.
     */
    publishTicket(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<void>;

    /**
     * Deletes the thread and messages of a ticket that could not be created.
     * It does not reject if they cannot be deleted.
     *
     * @param messages The thread and messages.
     */
    discardMessages(messages: NewTicketMessages): Promise<void>;

    /**
     * Checks whether the thread that the author of a ticket sees exists.
     *
     * @param ticket The ticket.
     * @returns Whether the thread exists.
     */
    hasUserThread(ticket: DatabaseSupportTicket): Promise<boolean>;

    /**
     * Checks whether the staff discussion thread of a ticket exists.
     *
     * @param ticket The ticket.
     * @returns Whether the thread exists.
     */
    hasStaffThread(ticket: DatabaseSupportTicket): Promise<boolean>;

    /**
     * Renders a ticket again in its control panel and tracking messages.
     *
     * @param ticket The ticket.
     * @param language The language of the control panel.
     * @returns Whether both messages were found and edited.
     */
    updateMessages(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<boolean>;

    /**
     * Locks and archives the threads of a ticket.
     *
     * @param ticket The ticket.
     */
    closeThreads(ticket: DatabaseSupportTicket): Promise<void>;

    /**
     * Unarchives and unlocks the threads of a ticket.
     *
     * @param ticket The ticket.
     */
    reopenThreads(ticket: DatabaseSupportTicket): Promise<void>;

    /**
     * Creates the thread that a ticket is moved to, with its control panel. In
     * a forum channel it is a public thread that starts with the control panel,
     * and in a text channel a private thread that the author is added to.
     *
     * @param ticket The ticket.
     * @param channel The channel to move the ticket to.
     * @param language The language of the user who moves it.
     * @returns Where the ticket would be, or `null` if the thread could not be
     * set up.
     */
    createMovedThread(
        ticket: DatabaseSupportTicket,
        channel: TextChannel | ForumChannel,
        language: Language,
    ): Promise<TicketLocation | null>;

    /**
     * Deletes a thread of `createMovedThread` that the ticket is not moved to.
     * It does not reject if it cannot be deleted.
     *
     * @param location The location of the thread.
     */
    discardMovedThread(location: TicketLocation): Promise<void>;

    /**
     * Posts a notice about the move in the thread that a ticket leaves, then
     * locks and archives it.
     *
     * @param ticket The ticket, at its old location.
     * @param newThreadChannelId The ID of the thread that holds the ticket now.
     * @param language The language of the notice.
     */
    retireThread(
        ticket: DatabaseSupportTicket,
        newThreadChannelId: Snowflake,
        language: Language,
    ): Promise<void>;
}
