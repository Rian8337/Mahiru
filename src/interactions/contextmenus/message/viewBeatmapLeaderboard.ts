import { MessageContextMenuInteractionHandler } from "@core/interactions/decorators";
import type { IMessageContextMenuInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ContextMenuMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IBeatmapLeaderboardPresenter } from "@discord/beatmaps/IBeatmapLeaderboardPresenter";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IBeatmapLookupService } from "@services/beatmaps/IBeatmapLookupService";
import type { II18nService } from "@services/i18n/II18nService";
import {
    ApplicationCommandType,
    ContextMenuCommandBuilder,
    type MessageContextMenuCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@MessageContextMenuInteractionHandler()
export class ViewBeatmapLeaderboardContextMenu implements IMessageContextMenuInteractionHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("View Beatmap Leaderboard")
        .setType(ApplicationCommandType.Message);

    readonly meta = {
        replyEphemeral: true,
    } satisfies ContextMenuMeta;

    constructor(
        @inject(dependencyTokens.beatmapLookupService)
        private readonly beatmapLookupService: IBeatmapLookupService,
        @inject(dependencyTokens.beatmapLeaderboardPresenter)
        private readonly beatmapLeaderboardPresenter: IBeatmapLeaderboardPresenter,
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
    }: InteractionHandlerContext<MessageContextMenuCommandInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator(
            "viewBeatmapLeaderboard",
            language,
        );

        const beatmapId = this.beatmapLookupService.getBeatmapIdFromMessage(
            interaction.targetMessage,
        );

        const hash = beatmapId
            ? await this.beatmapLookupService.getBeatmapHash(beatmapId)
            : null;

        if (hash === null) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    translate("beatmapNotFound"),
                ),
            });

            return;
        }

        await this.beatmapLeaderboardPresenter.showLeaderboard(
            interaction,
            hash,
        );
    }
}
