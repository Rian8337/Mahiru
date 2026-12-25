import type { Language } from "@localization/base/Language";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { EmbedBuilder, ModalBuilder, User } from "discord.js";

/**
 * What a ticket modal shows.
 */
export interface TicketModalOptions {
    readonly customId: string;
    readonly modalTitle: string;
    readonly titleLabel: string;
    readonly titlePlaceholder: string;
    readonly descriptionLabel: string;
    readonly descriptionPlaceholder: string;

    /**
     * The ticket whose title and description prefill the inputs.
     */
    readonly ticket?: Pick<DatabaseSupportTicket, "title" | "description">;
}

/**
 * What a list of tickets shows.
 */
export interface TicketListOptions {
    readonly title: string;
    readonly tickets: readonly DatabaseSupportTicket[];

    /**
     * The user that the embeds name as their author.
     */
    readonly author: User;

    /**
     * The color of the embeds.
     */
    readonly color: number;
    readonly language: Language;
}

/**
 * Renders support tickets for Discord.
 */
export interface ISupportTicketPresenter {
    /**
     * Builds the embed that shows a ticket to its users.
     *
     * @param ticket The ticket.
     * @param language The language of the embed.
     * @returns The embed.
     */
    buildUserEmbed(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): EmbedBuilder;

    /**
     * Builds the modal that asks for the title and description of a ticket, in
     * the text inputs `title` and `description`.
     *
     * @param options What the modal shows.
     * @returns The modal.
     */
    buildModal(options: TicketModalOptions): ModalBuilder;

    /**
     * Builds the pages of a list of tickets, with five tickets on each.
     *
     * @param options What the list shows.
     * @returns The embed of each page, and none if there are no tickets.
     */
    buildListPages(options: TicketListOptions): EmbedBuilder[];
}
