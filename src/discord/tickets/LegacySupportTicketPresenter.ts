import { SupportTicket } from "@database/utils/aliceDb/SupportTicket";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import type { II18nService } from "@services/i18n/II18nService";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import { EmbedCreator } from "@utils/creators/EmbedCreator";
import {
    ActionRowBuilder,
    EmbedBuilder,
    hyperlink,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
} from "discord.js";
import { inject } from "tsyringe";
import type {
    ISupportTicketPresenter,
    TicketListOptions,
    TicketModalOptions,
} from "./ISupportTicketPresenter";

const ticketsPerPage = 5;

// The user embed, status and thread link still come from the legacy
// `SupportTicket` class. The modal and the list are already in their final form,
// and carry over once the presenter renders tickets itself.
@Injectable(dependencyTokens.supportTicketPresenter)
export class LegacySupportTicketPresenter implements ISupportTicketPresenter {
    constructor(
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
    ) {}

    buildUserEmbed(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): EmbedBuilder {
        return new SupportTicket(ticket).toUserEmbed(language);
    }

    buildModal({
        customId,
        modalTitle,
        titleLabel,
        titlePlaceholder,
        descriptionLabel,
        descriptionPlaceholder,
        ticket,
    }: TicketModalOptions): ModalBuilder {
        const titleInput = new TextInputBuilder()
            .setCustomId("title")
            .setRequired(true)
            .setStyle(TextInputStyle.Short)
            .setMaxLength(100)
            .setPlaceholder(titlePlaceholder)
            .setLabel(titleLabel);

        const descriptionInput = new TextInputBuilder()
            .setCustomId("description")
            .setRequired(true)
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(1500)
            .setPlaceholder(descriptionPlaceholder)
            .setLabel(descriptionLabel);

        if (ticket) {
            titleInput.setValue(ticket.title);
            descriptionInput.setValue(ticket.description);
        }

        return new ModalBuilder()
            .setCustomId(customId)
            .setTitle(modalTitle)
            .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    titleInput,
                ),
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    descriptionInput,
                ),
            );
    }

    buildListPages({
        title,
        tickets,
        author,
        color,
        language,
    }: TicketListOptions): EmbedBuilder[] {
        const translate = this.i18n.createTranslator("ticket", language);
        // Shared by every page, because its footer icon is random.
        const base = EmbedCreator.createNormalEmbed({ author, color }).setTitle(
            title,
        );

        const fields = tickets.map((ticket, index) => {
            const supportTicket = new SupportTicket(ticket);
            const status = supportTicket.statusToString(language);
            const link = hyperlink(
                translate("ticketGoToChannel"),
                supportTicket.threadChannelURL,
            );

            return {
                name: `${(index + 1).toString()}. ${ticket.title}`,
                value: `${translate("ticketStatus")}: ${status} | ${link}`,
            };
        });

        const pages: EmbedBuilder[] = [];

        for (let i = 0; i < fields.length; i += ticketsPerPage) {
            pages.push(
                EmbedBuilder.from(base).addFields(
                    fields.slice(i, i + ticketsPerPage),
                ),
            );
        }

        return pages;
    }
}
