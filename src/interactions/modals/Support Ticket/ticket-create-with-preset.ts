import { ModalSubmitInteractionHandler } from "@core/interactions/decorators";
import type { IModalSubmitInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ModalSubmitMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { ITicketPresetProcessorRegistry } from "@discord/tickets/presets/ITicketPresetProcessorRegistry";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import type { ModalSubmitInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ModalSubmitInteractionHandler()
export class TicketCreateWithPresetModal implements IModalSubmitInteractionHandler {
    readonly meta = {
        replyEphemeral: true,
    } satisfies ModalSubmitMeta;

    constructor(
        @inject(dependencyTokens.ticketPresetProcessorRegistry)
        private readonly processorRegistry: ITicketPresetProcessorRegistry,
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
        const translate = this.i18n.createTranslator("ticketCreate", language);

        await this.responder.deferReply(interaction);

        const presetId = parseInt(interaction.customId.split("#")[1]);
        const processed = await this.processorRegistry
            .getProcessor(presetId)
            .processSubmission({
                userId: interaction.user.id,
                language,
                fields: interaction.fields,
            });

        if ("rejection" in processed) {
            // The rejection echoes what the user typed, which may contain `%s`,
            // so it cannot be the format string itself.
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject("%s", processed.rejection),
            });

            return;
        }

        const { title, description, assigneeIds } = processed.ticket;
        const result = await this.supportTicketService.create(
            interaction.user.id,
            title,
            description,
            language,
            { assigneeIds, presetId },
        );

        if (result.failed()) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("createTicketFailed"),
                    title,
                    description,
                ),
            });

            return;
        }

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                translate("createTicketSuccess"),
            ),
        });
    }
}
