import type { Language } from "@localization/base/Language";
import type { OperationResult } from "@structures/core/OperationResult";
import type { Snowflake } from "discord.js";

/**
 * Creates support tickets.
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
}
