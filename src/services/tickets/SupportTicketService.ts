import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ISupportTicketThreadGateway } from "@discord/tickets/ISupportTicketThreadGateway";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { Language } from "@localization/base/Language";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { OperationResult } from "@structures/core/OperationResult";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { ForumChannel, Snowflake, TextChannel } from "discord.js";
import type { FlatNamespace, ParseKeys } from "i18next";
import { inject } from "@dependencies/inject";
import type { ISupportTicketPolicy } from "./ISupportTicketPolicy";
import type {
    ISupportTicketService,
    SupportTicketReference,
    TicketMoveResult,
} from "./ISupportTicketService";

/**
 * An `ISupportTicketService` that saves tickets in the repository and shows
 * them in threads on Discord.
 */
@Injectable(dependencyTokens.supportTicketService)
export class SupportTicketService implements ISupportTicketService {
    constructor(
        @inject(dependencyTokens.supportTicketRepository)
        private readonly repository: ISupportTicketRepository,
        @inject(dependencyTokens.supportTicketThreadGateway)
        private readonly gateway: ISupportTicketThreadGateway,
        @inject(dependencyTokens.supportTicketPolicy)
        private readonly policy: ISupportTicketPolicy,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
    ) {}

    resolveTicket({
        channelId,
        authorId,
        ticketId,
    }: SupportTicketReference): Promise<DatabaseSupportTicket | null> {
        return authorId != null && ticketId != null
            ? this.repository.findByAuthor(authorId, ticketId)
            : this.repository.findByThreadChannel(channelId);
    }

    async create(
        authorId: Snowflake,
        title: string,
        description: string,
        language: Language,
        options?: {
            readonly assigneeIds?: Snowflake[];
            readonly presetId?: number;
        },
    ): Promise<OperationResult> {
        const ticketId = await this.repository.getNextTicketId(authorId);
        const messages = await this.gateway.openThread(
            authorId,
            ticketId,
            language,
        );

        if (!messages) {
            return this.createFailure(language, "supportTicket:invalidChannel");
        }

        const ticket: DatabaseSupportTicket = {
            ...messages,
            id: ticketId,
            authorId,
            assigneeIds: options?.assigneeIds ?? [],
            title,
            description,
            createdAt: new Date(),
            status: SupportTicketStatus.open,
            ...(options?.presetId !== undefined && {
                presetId: options.presetId,
            }),
        };

        const saved = await this.saveOrDiscard(
            () => this.repository.insertTicket(ticket),
            () => this.gateway.discardMessages(messages),
        );

        if (!saved) {
            return this.createFailure(
                language,
                "supportTicket:cannotSaveTicket",
            );
        }

        await this.gateway.publishTicket(ticket, language);

        return this.createSuccess();
    }

    // Assigning and unassigning take no language, so their failure reasons and
    // the ticket messages are in English.
    async assign(
        ticket: DatabaseSupportTicket,
        userId: Snowflake,
    ): Promise<OperationResult> {
        if (!this.isOpen(ticket)) {
            return this.createFailure("en", "supportTicket:ticketIsNotOpen");
        }

        if (ticket.assigneeIds.includes(userId)) {
            return this.createFailure(
                "en",
                "supportTicket:userIsAlreadyAssigned",
            );
        }

        if (!(await this.repository.addAssignee(ticket, userId))) {
            return this.createFailure("en", "supportTicket:cannotSaveTicket");
        }

        return this.showAssignees({
            ...ticket,
            assigneeIds: [...ticket.assigneeIds, userId],
        });
    }

    async unassign(
        ticket: DatabaseSupportTicket,
        userId: Snowflake,
    ): Promise<OperationResult> {
        if (!this.isOpen(ticket)) {
            return this.createFailure("en", "supportTicket:ticketIsNotOpen");
        }

        if (!ticket.assigneeIds.includes(userId)) {
            return this.createFailure("en", "supportTicket:userIsNotAssigned");
        }

        if (!(await this.repository.removeAssignee(ticket, userId))) {
            return this.createFailure("en", "supportTicket:cannotSaveTicket");
        }

        return this.showAssignees({
            ...ticket,
            assigneeIds: ticket.assigneeIds.filter((id) => id !== userId),
        });
    }

    async close(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<OperationResult> {
        if (!this.isOpen(ticket)) {
            return this.createFailure(
                language,
                "supportTicket:ticketIsNotOpen",
            );
        }

        if (!(await this.hasThreads(ticket))) {
            return this.createFailure(
                language,
                "supportTicket:cannotGetTicketMessage",
            );
        }

        const closedAt = new Date();

        if (!(await this.repository.markClosed(ticket, closedAt))) {
            return this.createFailure(
                language,
                "supportTicket:cannotSaveTicket",
            );
        }

        const closedTicket = {
            ...ticket,
            status: SupportTicketStatus.closed,
            closedAt,
        };

        // The threads are closed even if a message is missing.
        await this.gateway.updateMessages(closedTicket, language);
        await this.gateway.closeThreads(closedTicket);

        return this.createSuccess();
    }

    async reopen(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<OperationResult> {
        if (this.isOpen(ticket)) {
            return this.createFailure(language, "supportTicket:ticketIsOpen");
        }

        if (!this.policy.canReopen(ticket)) {
            return this.createFailure(
                language,
                "supportTicket:ticketIsTooOldToOpen",
            );
        }

        if (!(await this.hasThreads(ticket))) {
            return this.createFailure(
                language,
                "supportTicket:cannotGetTicketMessage",
            );
        }

        if (!(await this.repository.markOpen(ticket))) {
            return this.createFailure(
                language,
                "supportTicket:cannotSaveTicket",
            );
        }

        const openTicket = {
            ...ticket,
            status: SupportTicketStatus.open,
            closedAt: undefined,
        };

        await this.gateway.reopenThreads(openTicket);
        await this.gateway.updateMessages(openTicket, language);

        return this.createSuccess();
    }

    canModify(ticket: DatabaseSupportTicket, userId: Snowflake): boolean {
        return (
            this.config.botOwners.includes(userId) || ticket.authorId === userId
        );
    }

    async edit(
        ticket: DatabaseSupportTicket,
        title: string,
        description: string,
        language: Language,
    ): Promise<OperationResult> {
        if (!this.isOpen(ticket)) {
            return this.createFailure(
                language,
                "supportTicket:ticketIsNotOpen",
            );
        }

        if (
            !(await this.repository.updateDetails(ticket, title, description))
        ) {
            return this.createFailure(
                language,
                "supportTicket:cannotSaveTicket",
            );
        }

        await this.gateway.updateMessages(
            { ...ticket, title, description },
            language,
        );

        return this.createSuccess();
    }

    async move(
        ticket: DatabaseSupportTicket,
        channel: TextChannel | ForumChannel,
        language: Language,
    ): Promise<TicketMoveResult> {
        const fail = (key: ParseKeys<FlatNamespace[]>) => ({
            result: this.createFailure(language, key),
            threadChannelId: ticket.threadChannelId,
        });

        if (!this.isOpen(ticket)) {
            return fail("supportTicket:ticketIsNotOpen");
        }

        if (!(await this.gateway.hasUserThread(ticket))) {
            return fail("supportTicket:cannotGetTicketMessage");
        }

        const location = await this.gateway.createMovedThread(
            ticket,
            channel,
            language,
        );

        if (!location) {
            return fail("supportTicket:cannotCreateThread");
        }

        const saved = await this.saveOrDiscard(
            () => this.repository.updateLocation(ticket, location),
            () => this.gateway.discardMovedThread(location),
        );

        if (!saved) {
            return fail("supportTicket:cannotSaveTicket");
        }

        await this.gateway.retireThread(
            ticket,
            location.threadChannelId,
            language,
        );

        const updated = await this.gateway.updateMessages(
            { ...ticket, ...location },
            language,
        );

        return {
            result: updated
                ? this.createSuccess()
                : this.createFailure(
                      language,
                      "supportTicket:cannotGetTicketMessage",
                  ),
            threadChannelId: location.threadChannelId,
        };
    }

    // What was made on Discord for a ticket is removed if the ticket cannot be
    // saved, so that no thread is left behind.
    private async saveOrDiscard(
        save: () => Promise<boolean>,
        discard: () => Promise<void>,
    ): Promise<boolean> {
        let saved = false;

        try {
            saved = await save();
        } finally {
            if (!saved) {
                await discard();
            }
        }

        return saved;
    }

    private async showAssignees(
        ticket: DatabaseSupportTicket,
    ): Promise<OperationResult> {
        return (await this.gateway.updateMessages(ticket, "en"))
            ? this.createSuccess()
            : this.createFailure("en", "supportTicket:cannotGetTicketMessage");
    }

    private async hasThreads(ticket: DatabaseSupportTicket): Promise<boolean> {
        return (
            (await this.gateway.hasUserThread(ticket)) &&
            (await this.gateway.hasStaffThread(ticket))
        );
    }

    private isOpen({ status }: DatabaseSupportTicket): boolean {
        return status === SupportTicketStatus.open;
    }

    private createSuccess(): OperationResult<true> {
        return {
            success: true,
            reason: undefined,
            isSuccessful(): this is OperationResult<true> {
                return true;
            },
            failed(): this is OperationResult<false> {
                return false;
            },
        };
    }

    private createFailure(
        language: Language,
        key: ParseKeys<FlatNamespace[]>,
    ): OperationResult<false> {
        const reason = this.i18n.translate(language, key);

        return {
            success: false,
            reason,
            isSuccessful(): this is OperationResult<true> {
                return false;
            },
            failed(): this is OperationResult<false> {
                return true;
            },
        };
    }
}
