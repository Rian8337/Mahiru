import { ModalSubmitInteractionHandler } from "@core/interactions/decorators";
import type { IModalSubmitInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ModalSubmitMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import type { ModalSubmitInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ModalSubmitInteractionHandler()
export class TicketEditModal implements IModalSubmitInteractionHandler {
    readonly meta = {
        replyEphemeral: true,
    } satisfies ModalSubmitMeta;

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
    }: InteractionHandlerContext<ModalSubmitInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator("ticketEdit", language);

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

        // Whatever opens this modal checks this too, but the thread ID comes
        // back from the client, so it cannot be trusted on its own.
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

        const title = interaction.fields.getTextInputValue("title");
        const description = interaction.fields.getTextInputValue("description");

        const result = await this.supportTicketService.edit(
            ticket,
            title,
            description,
            language,
        );

        if (result.failed()) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("editTicketFailed"),
                    title,
                    description,
                ),
            });

            return;
        }

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                translate("editTicketSuccess"),
            ),
        });
    }
}
