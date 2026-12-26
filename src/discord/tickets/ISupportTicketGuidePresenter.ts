import type { Language } from "@localization/base/Language";
import type {
    ActionRowBuilder,
    ButtonBuilder,
    EmbedBuilder,
    User,
} from "discord.js";

/**
 * What a page of the support ticket guide shows.
 */
export interface TicketGuidePageOptions {
    /**
     * The custom ID of the button that was pressed to open the page.
     */
    readonly customId: string;

    /**
     * The title of the page.
     */
    readonly title: string;

    /**
     * The text of the page.
     */
    readonly description: string;

    /**
     * The user who reads the page.
     */
    readonly author: User;

    /**
     * The color of the page.
     */
    readonly color: number;

    /**
     * The language of the user.
     */
    readonly language: Language;
}

/**
 * Builds the pages of the support ticket guide.
 */
export interface ISupportTicketGuidePresenter {
    /**
     * Builds a page, with the buttons that open every page. The button of the
     * page itself is disabled.
     *
     * @param options What the page shows.
     * @returns The embed and buttons of the page.
     */
    buildPage(options: TicketGuidePageOptions): {
        embeds: EmbedBuilder[];
        components: ActionRowBuilder<ButtonBuilder>[];
    };
}
