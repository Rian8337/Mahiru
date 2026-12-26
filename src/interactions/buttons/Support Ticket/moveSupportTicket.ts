import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IPromptService } from "@discord/IPromptService";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import {
    ChannelType,
    ForumChannel,
    TextChannel,
    channelMention,
    type ButtonInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@ButtonInteractionHandler()
export class MoveSupportTicketButton implements IButtonInteractionHandler {
    readonly meta = {
        cooldown: 30,
        replyEphemeral: true,
    } satisfies ButtonMeta;

    constructor(
        @inject(dependencyTokens.supportTicketRepository)
        private readonly supportTicketRepository: ISupportTicketRepository,
        @inject(dependencyTokens.supportTicketService)
        private readonly supportTicketService: ISupportTicketService,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.promptService)
        private readonly promptService: IPromptService,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
    ) {}

    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ButtonInteraction>): Promise<void> {
        if (!interaction.inCachedGuild()) {
            return;
        }

        const translate = this.i18n.createTranslator(
            "moveSupportTicket",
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

        if (
            ticket.authorId !== interaction.user.id &&
            !interaction.member.roles.cache.hasAny(...this.config.verifyPerm)
        ) {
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

        const selection = await this.promptService.askForChannel(
            interaction,
            {
                content: this.formatter.formatWarn(
                    translate("selectChannelPrompt"),
                ),
            },
            [ChannelType.GuildText, ChannelType.GuildForum],
            [interaction.user.id],
            30,
        );

        if (!selection) {
            return;
        }

        await this.responder.deferUpdate(selection);

        const channel = selection.channels.first();

        if (
            !(channel instanceof TextChannel) &&
            !(channel instanceof ForumChannel)
        ) {
            return;
        }

        const moved = await this.supportTicketService.move(
            ticket,
            channel,
            language,
        );

        if (moved.result.failed()) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("moveTicketFailed"),
                    moved.result.reason,
                ),
            });

            return;
        }

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                translate("moveTicketSuccess"),
                channelMention(moved.threadChannelId),
            ),
        });
    }
}
