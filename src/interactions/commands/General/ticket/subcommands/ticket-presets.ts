import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IPromptService } from "@discord/IPromptService";
import type { ISupportTicketPresetRepository } from "@repositories/ISupportTicketPresetRepository";
import type { II18nService } from "@services/i18n/II18nService";
import { EmbedCreator } from "@utils/creators/EmbedCreator";
import {
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
    EmbedBuilder,
    bold,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class TicketPresetsSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("presets")
        .setDescription("Lists all available ticket presets.");

    readonly meta = {} satisfies SubcommandMeta;

    constructor(
        @inject(dependencyTokens.supportTicketPresetRepository)
        private readonly presetRepository: ISupportTicketPresetRepository,
        @inject(dependencyTokens.promptService)
        private readonly promptService: IPromptService,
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
        if (!interaction.inCachedGuild()) {
            return;
        }

        const translate = this.i18n.createTranslator("ticket", language);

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

        const presetsPerPage = 5;
        const base = EmbedCreator.createNormalEmbed({
            author: interaction.user,
            color: interaction.member.displayColor,
        }).setTitle(translate("ticketPresetListEmbedTitle"));

        await this.promptService.showPages(
            interaction,
            [interaction.user.id],
            Math.ceil(presets.length / presetsPerPage),
            90,
            (page) => {
                const description = presets
                    .slice(presetsPerPage * (page - 1), presetsPerPage * page)
                    .map(
                        (preset) =>
                            `${bold("ID")}: ${preset.id.toString()}\n${preset.name}`,
                    )
                    .join("\n\n");

                return {
                    embeds: [
                        EmbedBuilder.from(base).setDescription(description),
                    ],
                };
            },
        );
    }
}
