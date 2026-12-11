import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { II18nService } from "@services/i18n/II18nService";
import {
    ActionRowBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    type ButtonInteraction,
} from "discord.js";
import { inject } from "tsyringe";

@ButtonInteractionHandler()
export class CreateSupportTicketButton implements IButtonInteractionHandler {
    readonly meta = {
        cooldown: 300,
        instantDeferInDebug: false,
    } satisfies ButtonMeta;

    constructor(
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
    ) {}

    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ButtonInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator(
            "createSupportTicket",
            language,
        );

        const modal = new ModalBuilder()
            .setCustomId("ticket-create")
            .setTitle(translate("modalTitle"))
            .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder()
                        .setCustomId("title")
                        .setRequired(true)
                        .setStyle(TextInputStyle.Short)
                        .setMaxLength(100)
                        .setPlaceholder(translate("modalTitlePlaceholder"))
                        .setLabel(translate("modalTitleLabel")),
                ),
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder()
                        .setCustomId("description")
                        .setRequired(true)
                        .setStyle(TextInputStyle.Paragraph)
                        .setMaxLength(1500)
                        .setPlaceholder(
                            translate("modalDescriptionPlaceholder"),
                        )
                        .setLabel(translate("modalDescriptionLabel")),
                ),
            );

        await this.responder.showModal(interaction, modal);
    }
}
