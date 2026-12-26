import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IPromptService } from "@discord/IPromptService";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import {
    ChannelType,
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class TicketMoveSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("move")
        .setDescription("Moves a ticket to a channel.")
        .addChannelOption((option) =>
            option
                .setName("channel")
                .setRequired(true)
                .setDescription("The channel to move the ticket to.")
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum),
        )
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

    readonly meta = {} satisfies SubcommandMeta;

    constructor(
        @inject(dependencyTokens.supportTicketService)
        private readonly supportTicketService: ISupportTicketService,
        @inject(dependencyTokens.promptService)
        private readonly promptService: IPromptService,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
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
    }: InteractionHandlerContext<ChatInputCommandInteraction>): Promise<void> {
        if (!interaction.inCachedGuild()) {
            return;
        }

        const translate = this.i18n.createTranslator("ticket", language);
        const channel = interaction.options.getChannel("channel", true, [
            ChannelType.GuildText,
            ChannelType.GuildForum,
        ]);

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

        if (ticket.status !== SupportTicketStatus.open) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("ticketIsNotOpen"),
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

        const confirmed = await this.promptService.askForConfirmation(
            interaction,
            {
                content: this.formatter.formatWarn(
                    translate("moveTicketConfirm"),
                    channel.toString(),
                ),
            },
            [interaction.user.id],
            15,
            language,
        );

        if (!confirmed) {
            return;
        }

        const { result } = await this.supportTicketService.move(
            ticket,
            channel,
            language,
        );

        if (result.failed()) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("moveTicketFailed"),
                    result.reason,
                ),
            });

            return;
        }

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                translate("moveTicketSuccess"),
                channel.toString(),
            ),
        });
    }
}
