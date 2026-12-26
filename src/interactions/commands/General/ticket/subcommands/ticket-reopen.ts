import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import {
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class TicketReopenSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("reopen")
        .setDescription("Reopens a ticket.")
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
        permissions: ["Speak"],
    } satisfies SubcommandMeta;

    constructor(
        @inject(dependencyTokens.supportTicketService)
        private readonly supportTicketService: ISupportTicketService,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ChatInputCommandInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator("ticket", language);

        await this.responder.deferReply(interaction);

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

        if (ticket.status === SupportTicketStatus.open) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(translate("ticketIsOpen")),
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

        const result = await this.supportTicketService.reopen(ticket, language);

        if (result.failed()) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("reopenTicketFailed"),
                    result.reason,
                ),
            });

            return;
        }

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                translate("reopenTicketSuccess"),
            ),
        });
    }
}
