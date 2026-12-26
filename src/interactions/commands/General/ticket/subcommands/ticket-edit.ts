import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { ISupportTicketPresenter } from "@discord/tickets/ISupportTicketPresenter";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import {
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class TicketEditSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("edit")
        .setDescription("Edits a ticket.")
        .addUserOption((option) =>
            option
                .setName("author")
                .setDescription(
                    "The user who opened the ticket. If unspecified, will default to the ticket in the channel.",
                ),
        )
        .addIntegerOption((option) =>
            option
                .setName("id")
                .setDescription(
                    "The ID of the ticket. If unspecified, will default to the ticket in the channel.",
                )
                .setMinValue(1),
        );

    readonly meta = {
        cooldown: 5,
        instantDeferInDebug: false,
    } satisfies SubcommandMeta;

    constructor(
        @inject(dependencyTokens.supportTicketService)
        private readonly supportTicketService: ISupportTicketService,
        @inject(dependencyTokens.supportTicketPresenter)
        private readonly presenter: ISupportTicketPresenter,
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
    }: InteractionHandlerContext<ChatInputCommandInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator("ticket", language);

        const ticket = await this.supportTicketService.resolveTicket({
            channelId: interaction.channelId,
            authorId: interaction.options.getUser("author")?.id,
            ticketId: interaction.options.getInteger("id"),
        });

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

        await this.responder.showModal(
            interaction,
            this.presenter.buildModal({
                customId: `ticket-edit#${ticket.threadChannelId}`,
                modalTitle: translate("ticketEditModalTitle"),
                titleLabel: translate("ticketModalTitleLabel"),
                titlePlaceholder: translate("ticketModalTitlePlaceholder"),
                descriptionLabel: translate("ticketModalDescriptionLabel"),
                descriptionPlaceholder: translate(
                    "ticketModalDescriptionPlaceholder",
                ),
                ticket,
            }),
        );
    }
}
