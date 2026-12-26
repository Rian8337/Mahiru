import { SupportTicket } from "@database/utils/aliceDb/SupportTicket";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { OperationResult } from "@structures/core/OperationResult";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { ForumChannel, Snowflake, TextChannel } from "discord.js";
import { inject } from "tsyringe";
import type {
    ISupportTicketService,
    SupportTicketReference,
    TicketMoveResult,
} from "./ISupportTicketService";

// A transitional adapter over the legacy `SupportTicket` class, which will be
// replaced once tickets move into a repository and a service. Every operation on
// a ticket rebuilds a `SupportTicket` from the data that it is given.
@Injectable(dependencyTokens.supportTicketService)
export class LegacySupportTicketService implements ISupportTicketService {
    constructor(
        @inject(dependencyTokens.supportTicketRepository)
        private readonly supportTicketRepository: ISupportTicketRepository,
    ) {}

    resolveTicket({
        channelId,
        authorId,
        ticketId,
    }: SupportTicketReference): Promise<DatabaseSupportTicket | null> {
        return authorId != null && ticketId != null
            ? this.supportTicketRepository.findByAuthor(authorId, ticketId)
            : this.supportTicketRepository.findByThreadChannel(channelId);
    }

    create(
        authorId: Snowflake,
        title: string,
        description: string,
        language: Language,
        options?: {
            readonly assigneeIds?: Snowflake[];
            readonly presetId?: number;
        },
    ): Promise<OperationResult> {
        return SupportTicket.create(
            authorId,
            title,
            description,
            options?.assigneeIds,
            options?.presetId,
            language,
        );
    }

    // No language is passed, as before: the reason for a failure and the
    // ticket messages are in English.
    assign(
        ticket: DatabaseSupportTicket,
        userId: Snowflake,
    ): Promise<OperationResult> {
        return new SupportTicket(ticket).assign(userId);
    }

    unassign(
        ticket: DatabaseSupportTicket,
        userId: Snowflake,
    ): Promise<OperationResult> {
        return new SupportTicket(ticket).unassign(userId);
    }

    close(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<OperationResult> {
        return new SupportTicket(ticket).close(language);
    }

    reopen(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<OperationResult> {
        return new SupportTicket(ticket).reopen(language);
    }

    canModify(ticket: DatabaseSupportTicket, userId: Snowflake): boolean {
        return new SupportTicket(ticket).canModify(userId);
    }

    edit(
        ticket: DatabaseSupportTicket,
        title: string,
        description: string,
        language: Language,
    ): Promise<OperationResult> {
        return new SupportTicket(ticket).edit(title, description, language);
    }

    // `SupportTicket.move` writes the new thread onto its own instance, so the
    // ID is read back from there.
    async move(
        ticket: DatabaseSupportTicket,
        channel: TextChannel | ForumChannel,
        language: Language,
    ): Promise<TicketMoveResult> {
        const supportTicket = new SupportTicket(ticket);
        const result = await supportTicket.move(channel, language);

        return { result, threadChannelId: supportTicket.threadChannelId };
    }
}
