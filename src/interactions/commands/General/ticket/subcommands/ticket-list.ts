import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IPromptService } from "@discord/IPromptService";
import type { ISupportTicketPresenter } from "@discord/tickets/ISupportTicketPresenter";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import { StringHelper } from "@utils/helpers/StringHelper";
import {
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class TicketListSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("list")
        .setDescription("Lists all tickets from you or a user.")
        .addUserOption((option) =>
            option
                .setName("author")
                .setDescription(
                    "The user who opened the ticket. Defaults to yourself.",
                ),
        )
        .addIntegerOption((option) =>
            option
                .setName("status")
                .setDescription(
                    "The ticket status to filter for. If unspecified, no status filter is applied.",
                )
                .addChoices(
                    { name: "Open", value: SupportTicketStatus.open },
                    { name: "Closed", value: SupportTicketStatus.closed },
                ),
        );

    readonly meta = {
        permissions: ["Special"],
    } satisfies SubcommandMeta;

    constructor(
        @inject(dependencyTokens.supportTicketRepository)
        private readonly supportTicketRepository: ISupportTicketRepository,
        @inject(dependencyTokens.supportTicketPresenter)
        private readonly presenter: ISupportTicketPresenter,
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
        const author =
            interaction.options.getUser("author") ?? interaction.user;
        const status: SupportTicketStatus | null =
            interaction.options.getInteger("status");

        if (
            author.id !== interaction.user.id &&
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

        const tickets = await this.supportTicketRepository.listByAuthor(
            author.id,
            status,
        );

        if (tickets.length === 0) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("noTicketsFound"),
                ),
            });

            return;
        }

        const pages = this.presenter.buildListPages({
            title: StringHelper.formatString(
                translate("ticketListEmbedTitle"),
                author.username,
            ),
            tickets,
            author: interaction.user,
            color: interaction.member.displayColor,
            language,
        });

        await this.promptService.showPages(
            interaction,
            [interaction.user.id],
            pages.length,
            120,
            (page) => ({ embeds: [pages[page - 1]] }),
        );
    }
}
