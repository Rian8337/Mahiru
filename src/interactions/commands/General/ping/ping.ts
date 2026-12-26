import { ChatInputInteractionHandler } from "@core/interactions/decorators";
import type { IChatInputInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ChatInputMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { CommandCategory } from "@enums/core/CommandCategory";
import type { II18nService } from "@services/i18n/II18nService";
import type { IPingService } from "@services/ping/IPingService";
import { EmbedCreator } from "@utils/creators/EmbedCreator";
import {
    SlashCommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@ChatInputInteractionHandler()
export class PingCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("ping")
        .setDescription("Pong!");

    readonly meta = {
        category: CommandCategory.general,
        examples: [
            {
                command: "ping",
                description: "will give my websocket ping to Discord.",
            },
        ],
    } satisfies ChatInputMeta;

    constructor(
        @inject(dependencyTokens.pingService)
        private readonly pingService: IPingService,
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
        const translate = this.i18n.createTranslator("ping", language);

        await this.responder.deferReply(interaction);

        const latencies = await this.pingService.measureLatencies();

        const embed = EmbedCreator.createNormalEmbed({
            author: interaction.user,
            // Only a member of a cached guild is a `GuildMember`. Elsewhere,
            // such as in a direct message, there is no display color.
            color: interaction.inCachedGuild()
                ? interaction.member.displayColor
                : undefined,
        });

        embed.addFields(
            {
                name: translate("discordWs"),
                value: `${latencies.discordWs}ms`,
            },
            {
                name: translate("droidServer"),
                value: `${latencies.droidServer}ms`,
            },
            {
                name: translate("elainaDb"),
                value: `${latencies.elainaDb}ms`,
            },
            {
                name: translate("aliceDb"),
                value: `${latencies.aliceDb}ms`,
            },
        );

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(translate("pong")),
            embeds: [embed],
        });
    }
}
