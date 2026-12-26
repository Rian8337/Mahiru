import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import type { ButtonInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ButtonInteractionHandler()
export class UnassignSupportTicketButton implements IButtonInteractionHandler {
    readonly meta = {
        cooldown: 5,
        replyEphemeral: true,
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

    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ButtonInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator(
            "unassignSupportTicket",
            language,
        );

        await this.responder.deferReply(interaction);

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

        const result = await this.supportTicketService.unassign(
            ticket,
            interaction.user.id,
        );

        if (result.failed()) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("unassignTicketFailed"),
                    result.reason,
                ),
            });

            return;
        }

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                translate("unassignTicketSuccess"),
            ),
        });
    }
}
