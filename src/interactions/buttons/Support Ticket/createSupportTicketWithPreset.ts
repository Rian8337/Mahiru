import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IPromptService } from "@discord/IPromptService";
import type { ITicketPresetProcessorRegistry } from "@discord/tickets/presets/ITicketPresetProcessorRegistry";
import type { ISupportTicketPresetRepository } from "@repositories/ISupportTicketPresetRepository";
import type { II18nService } from "@services/i18n/II18nService";
import type { ButtonInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ButtonInteractionHandler()
export class CreateSupportTicketWithPresetButton implements IButtonInteractionHandler {
    readonly meta = {
        cooldown: 300,
        replyEphemeral: true,
    } satisfies ButtonMeta;

    constructor(
        @inject(dependencyTokens.supportTicketPresetRepository)
        private readonly presetRepository: ISupportTicketPresetRepository,
        @inject(dependencyTokens.ticketPresetProcessorRegistry)
        private readonly processorRegistry: ITicketPresetProcessorRegistry,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.promptService)
        private readonly promptService: IPromptService,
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
            "createSupportTicketWithPreset",
            language,
        );

        await this.responder.deferReply(interaction);

        const presets = await this.presetRepository.listPresets();

        if (presets.length === 0) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("noTicketPresetsExist"),
                ),
            });

            return;
        }

        const selection = await this.promptService.askForString(
            interaction,
            {
                content: this.formatter.formatWarn(
                    translate("selectPresetPrompt"),
                ),
            },
            presets.map((preset) => ({
                value: preset.id.toString(),
                label: preset.name,
            })),
            [interaction.user.id],
            60,
        );

        if (!selection) {
            return;
        }

        const preset = await this.presetRepository.findById(
            parseInt(selection.values[0]),
        );

        if (!preset) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("presetNotFound"),
                ),
            });

            return;
        }

        // The modal has to answer the selection, which was not deferred.
        await this.responder.showModal(
            selection,
            this.processorRegistry
                .getProcessor(preset.id)
                .buildModal(preset, language),
        );

        // Delete the left-over select menu, which is a reply to the button.
        await interaction.deleteReply();
    }
}
