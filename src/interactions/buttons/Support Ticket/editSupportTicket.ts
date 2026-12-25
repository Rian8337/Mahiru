import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import {
    ActionRowBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    type ButtonInteraction,
} from "discord.js";
import { inject } from "tsyringe";

@ButtonInteractionHandler()
export class EditSupportTicketButton implements IButtonInteractionHandler {
    readonly meta = {
        cooldown: 5,
        replyEphemeral: true,
        instantDeferInDebug: false,
    } satisfies ButtonMeta;

    constructor(
        @inject(dependencyTokens.supportTicketRepository)
        private readonly supportTicketRepository: ISupportTicketRepository,
        @inject(dependencyTokens.supportTicketService)
        private readonly supportTicketService: ISupportTicketService,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    // Nothing here defers, because a modal cannot be shown after a deferral.
    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ButtonInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator(
            "editSupportTicket",
            language,
        );

        const threadChannelId = interaction.customId.split("#")[1];
        const ticket =
            await this.supportTicketRepository.findByThreadChannel(
                threadChannelId,
            );

        if (!ticket) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("ticketNotFound"),
                ),
            });

            return;
        }

        if (ticket.status !== SupportTicketStatus.open) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("ticketIsNotOpen"),
                ),
            });

            return;
        }

        if (!this.supportTicketService.canModify(ticket, interaction.user.id)) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    this.i18n.translate(
                        language,
                        "interactionPipeline:noPermissionToExecuteCommand",
                    ),
                ),
            });

            return;
        }

        const modal = new ModalBuilder()
            .setCustomId(`ticket-edit#${threadChannelId}`)
            .setTitle(translate("modalTitle"))
            .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder()
                        .setCustomId("title")
                        .setRequired(true)
                        .setStyle(TextInputStyle.Short)
                        .setMaxLength(100)
                        .setPlaceholder(translate("modalTitlePlaceholder"))
                        .setLabel(translate("modalTitleLabel"))
                        .setValue(ticket.title),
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
                        .setLabel(translate("modalDescriptionLabel"))
                        .setValue(ticket.description),
                ),
            );

        await this.responder.showModal(interaction, modal);
    }
}
