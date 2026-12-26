import { Constants } from "@core/Constants";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { Symbols } from "@enums/utils/Symbols";
import type { Language } from "@localization/base/Language";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketPolicy } from "@services/tickets/ISupportTicketPolicy";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import { EmbedCreator } from "@utils/creators/EmbedCreator";
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    channelLink,
    EmbedBuilder,
    hyperlink,
    messageLink,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    time,
    TimestampStyles,
    userMention,
} from "discord.js";
import { inject } from "@dependencies/inject";
import type {
    ISupportTicketPresenter,
    TicketListOptions,
    TicketModalOptions,
} from "./ISupportTicketPresenter";

const ticketsPerPage = 5;

// The most that Discord allows in the value of an embed field.
const fieldValueLimit = 1024;

/**
 * An `ISupportTicketPresenter` whose embeds spread a long description over
 * several fields.
 */
@Injectable(dependencyTokens.supportTicketPresenter)
export class SupportTicketPresenter implements ISupportTicketPresenter {
    constructor(
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.supportTicketPolicy)
        private readonly policy: ISupportTicketPolicy,
    ) {}

    buildUserEmbed(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): EmbedBuilder {
        const translate = this.i18n.createTranslator("supportTicket", language);
        const [first = ticket.description, ...rest] = this.splitDescription(
            ticket.description,
        );

        return this.buildEmbed(ticket, language)
            .setColor(this.isOpen(ticket) ? "LuminousVividPink" : "Purple")
            .addFields(
                { name: translate("embedTicketDescription"), value: first },
                // The zero width space leaves the name invisible.
                ...rest.map((value) => ({ name: "\u200b", value })),
            );
    }

    buildStaffEmbed(ticket: DatabaseSupportTicket): EmbedBuilder {
        const translate = this.i18n.createTranslator("supportTicket", "en");
        const { description } = ticket;

        return this.buildEmbed(ticket, "en")
            .setColor(this.isOpen(ticket) ? "Green" : "Purple")
            .addFields({
                name: translate("embedTicketDescription"),
                value:
                    description.length > 250
                        ? description.substring(0, 248) + "..."
                        : description,
            });
    }

    buildControlPanelButtons(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): ActionRowBuilder<ButtonBuilder>[] {
        const translate = this.i18n.createTranslator("supportTicket", language);
        const { threadChannelId } = ticket;
        const row = new ActionRowBuilder<ButtonBuilder>();

        if (this.isOpen(ticket)) {
            row.addComponents(
                new ButtonBuilder()
                    .setCustomId(`editSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.pencil)
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(false)
                    .setLabel(translate("userControlPanelEditButtonLabel")),
                new ButtonBuilder()
                    .setCustomId(`closeSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.inboxTray)
                    .setStyle(ButtonStyle.Danger)
                    .setLabel(translate("userControlPanelCloseButtonLabel")),
                new ButtonBuilder()
                    .setCustomId(`moveSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.books)
                    .setStyle(ButtonStyle.Danger)
                    .setLabel(translate("userControlPanelMoveButtonLabel")),
            );
        } else if (this.policy.canReopen(ticket)) {
            row.addComponents(this.buildReopenButton(ticket, language));
        }

        row.addComponents(
            new ButtonBuilder()
                .setEmoji(Symbols.magnifyingGlassTiltedRight)
                .setStyle(ButtonStyle.Link)
                .setLabel(
                    translate("userControlPanelTrackingMessageButtonLabel"),
                )
                .setURL(
                    messageLink(
                        Constants.supportTicketStaffChannel,
                        ticket.trackingMessageId,
                        Constants.mainServer,
                    ),
                ),
        );

        return [row];
    }

    buildTrackingButtons(
        ticket: DatabaseSupportTicket,
    ): ActionRowBuilder<ButtonBuilder>[] {
        const translate = this.i18n.createTranslator("supportTicket", "en");
        const { threadChannelId } = ticket;
        const channelButton = new ButtonBuilder()
            .setEmoji(Symbols.magnifyingGlassTiltedRight)
            .setStyle(ButtonStyle.Link)
            .setLabel(translate("trackingMessageTicketChannelButtonLabel"))
            .setURL(this.buildThreadLink(ticket));

        if (!this.isOpen(ticket)) {
            const row = new ActionRowBuilder<ButtonBuilder>();

            if (this.policy.canReopen(ticket)) {
                row.addComponents(this.buildReopenButton(ticket, "en"));
            }

            return [row.addComponents(channelButton)];
        }

        return [
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder()
                    .setCustomId(`assignSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.bookmark)
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(false)
                    .setLabel(translate("trackingMessageAssignButtonLabel")),
                new ButtonBuilder()
                    .setCustomId(`unassignSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.label)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(false)
                    .setLabel(translate("trackingMessageUnassignButtonLabel")),
                new ButtonBuilder()
                    .setCustomId(`editSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.pencil)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(false)
                    .setLabel(translate("userControlPanelEditButtonLabel")),
                new ButtonBuilder()
                    .setCustomId(`moveSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.books)
                    .setStyle(ButtonStyle.Danger)
                    .setLabel(translate("trackingMessageMoveButtonLabel")),
                new ButtonBuilder()
                    .setCustomId(`closeSupportTicket#${threadChannelId}`)
                    .setEmoji(Symbols.inboxTray)
                    .setStyle(ButtonStyle.Danger)
                    .setLabel(translate("userControlPanelCloseButtonLabel")),
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(channelButton),
        ];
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
            const status = this.translateStatus(ticket, language);
            const link = hyperlink(
                translate("ticketGoToChannel"),
                this.buildThreadLink(ticket),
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

    // Everything that the user and staff embeds share: all but the color and
    // the description.
    private buildEmbed(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): EmbedBuilder {
        const translate = this.i18n.createTranslator("supportTicket", language);
        const { authorId, assigneeIds, closedAt, presetId } = ticket;

        const preset =
            presetId !== undefined
                ? ` | ${translate("embedTicketFromPreset", { presetId })}`
                : "";

        const embed = EmbedCreator.createNormalEmbed({
            footerText: `${translate("embedStatus")}: ${this.translateStatus(ticket, language)}${preset}`,
        })
            .setTitle(ticket.title)
            .setTimestamp(ticket.createdAt)
            .addFields({
                name: translate("embedAuthor"),
                value: `${userMention(authorId)} (${authorId})`,
                inline: true,
            });

        if (closedAt) {
            embed.addFields({
                name: translate("embedCloseDate"),
                value: time(closedAt, TimestampStyles.LongDateTime),
                inline: true,
            });
        }

        return embed.addFields({
            name: translate("embedTicketAssignees"),
            value:
                assigneeIds
                    .map((id) => `- ${userMention(id)} (${id})`)
                    .join("\n") || translate("none"),
        });
    }

    // Splits after the last whitespace that fits in a field, and otherwise at
    // the limit. Parts with only whitespace are left out, because Discord
    // rejects them.
    private splitDescription(description: string): string[] {
        const parts: string[] = [];
        let rest = description;

        while (rest.length > fieldValueLimit) {
            const window = rest.slice(0, fieldValueLimit);
            const whitespace = /\s\S*$/.exec(window)?.index;
            let end = fieldValueLimit;

            if (
                whitespace !== undefined &&
                window.slice(0, whitespace).trim() !== ""
            ) {
                end = whitespace + 1;
            } else if (/[\ud800-\udbff]$/.test(window)) {
                // The limit falls inside a surrogate pair.
                end--;
            }

            parts.push(rest.slice(0, end));
            rest = rest.slice(end);
        }

        parts.push(rest);

        return parts.filter((part) => part.trim() !== "");
    }

    private buildReopenButton(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): ButtonBuilder {
        return new ButtonBuilder()
            .setCustomId(`reopenSupportTicket#${ticket.threadChannelId}`)
            .setEmoji(Symbols.outboxTray)
            .setStyle(ButtonStyle.Primary)
            .setLabel(
                this.i18n.translate(
                    language,
                    "supportTicket:userControlPanelOpenButtonLabel",
                ),
            );
    }

    private buildThreadLink({ threadChannelId }: DatabaseSupportTicket) {
        return channelLink(threadChannelId, Constants.mainServer);
    }

    private isOpen({ status }: DatabaseSupportTicket): boolean {
        return status === SupportTicketStatus.open;
    }

    private translateStatus(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): string {
        return this.i18n.translate(
            language,
            this.isOpen(ticket)
                ? "supportTicket:embedTicketOpen"
                : "supportTicket:embedTicketClosed",
        );
    }
}
