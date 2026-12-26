import type { Language } from "@localization/base/Language";
import type { OperationResult } from "@structures/core/OperationResult";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { Nullish } from "@structures/utils/Nullish";
import type { ForumChannel, Snowflake, TextChannel } from "discord.js";

/**
 * The outcome of moving a ticket.
 */
export interface TicketMoveResult {
    /**
     * Whether the move succeeded, with the reason if it failed.
     */
    readonly result: OperationResult;

    /**
     * The ID of the thread channel that holds the ticket after the attempt.
     */
    readonly threadChannelId: Snowflake;
}

/**
 * What a user gave to refer to a support ticket.
 */
export interface SupportTicketReference {
    /**
     * The channel that the user is in.
     */
    readonly channelId: Snowflake;

    /**
     * The author of the ticket.
     */
    readonly authorId?: Nullish<Snowflake>;

    /**
     * The number of the ticket, which is only unique per author.
     */
    readonly ticketId?: Nullish<number>;
}

/**
 * Creates and manages support tickets.
 */
export interface ISupportTicketService {
    /**
     * Resolves the ticket with the given author and number if both are given,
     * and otherwise the ticket whose thread is the given channel.
     *
     * @param reference What the user gave.
     * @returns The ticket, or `null` if there is none.
     */
    resolveTicket(
        reference: SupportTicketReference,
    ): Promise<DatabaseSupportTicket | null>;

    /**
     * Creates a support ticket.
     *
     * @param authorId The Discord ID of the user who opens the ticket.
     * @param title The title of the ticket.
     * @param description The description of the ticket.
     * @param language The language to create the ticket in.
     * @param options Who to assign to the ticket, and the ID of the preset
     * that it is created from.
     * @returns The result of the creation, with the reason if it failed.
     */
    create(
        authorId: Snowflake,
        title: string,
        description: string,
        language: Language,
        options?: {
            readonly assigneeIds?: Snowflake[];
            readonly presetId?: number;
        },
    ): Promise<OperationResult>;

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

    /**
     * Moves an open ticket to another channel, in a new thread.
     *
     * @param ticket The ticket.
     * @param channel The channel to move the ticket to.
     * @param language The language of the user who moves it.
     * @returns The result of the move and the ticket's thread channel.
     */
    move(
        ticket: DatabaseSupportTicket,
        channel: TextChannel | ForumChannel,
        language: Language,
    ): Promise<TicketMoveResult>;
}
