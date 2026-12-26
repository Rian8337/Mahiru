import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { Symbols } from "@enums/utils/Symbols";
import type { II18nService } from "@services/i18n/II18nService";
import { EmbedCreator } from "@utils/creators/EmbedCreator";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { inject } from "@dependencies/inject";
import type {
    ISupportTicketGuidePresenter,
    TicketGuidePageOptions,
} from "./ISupportTicketGuidePresenter";

/**
 * An `ISupportTicketGuidePresenter` with a row of five buttons.
 */
@Injectable(dependencyTokens.supportTicketGuidePresenter)
export class SupportTicketGuidePresenter implements ISupportTicketGuidePresenter {
    constructor(
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
    ) {}

    buildPage({
        customId,
        title,
        description,
        author,
        color,
        language,
    }: TicketGuidePageOptions) {
        const translate = this.i18n.createTranslator(
            "supportTicketGuide",
            language,
        );

        // The initial page counts as the home page, so Home is disabled on it.
        const currentPageId =
            customId === "initialSupportTicketGuide"
                ? "supportTicketGuideHome"
                : customId;

        const createButton = (
            buttonId: string,
            style: ButtonStyle,
            emoji: Symbols,
            label: string,
        ) =>
            new ButtonBuilder()
                .setCustomId(buttonId)
                .setDisabled(currentPageId === buttonId)
                .setStyle(style)
                .setEmoji(emoji)
                .setLabel(label);

        return {
            embeds: [
                EmbedCreator.createNormalEmbed({ author, color })
                    .setTitle(title)
                    .setDescription(description),
            ],
            components: [
                new ActionRowBuilder<ButtonBuilder>().addComponents(
                    createButton(
                        "supportTicketGuideHome",
                        ButtonStyle.Primary,
                        Symbols.house,
                        translate("buttons.home"),
                    ),
                    createButton(
                        "supportTicketGuidePurpose",
                        ButtonStyle.Secondary,
                        Symbols.wrench,
                        translate("buttons.purpose"),
                    ),
                    createButton(
                        "supportTicketGuideCreation",
                        ButtonStyle.Secondary,
                        Symbols.memo,
                        translate("buttons.writingTicket"),
                    ),
                    createButton(
                        "supportTicketGuidePresets",
                        ButtonStyle.Secondary,
                        Symbols.bookmarkTabs,
                        translate("buttons.ticketPresets"),
                    ),
                    createButton(
                        "supportTicketGuideDosDonts",
                        ButtonStyle.Secondary,
                        Symbols.bookmarkTabs,
                        translate("buttons.dosAndDonts"),
                    ),
                ),
            ],
        };
    }
}
