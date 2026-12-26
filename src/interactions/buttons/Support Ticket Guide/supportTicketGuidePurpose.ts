import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { ISupportTicketGuidePresenter } from "@discord/tickets/ISupportTicketGuidePresenter";
import type { II18nService } from "@services/i18n/II18nService";
import type { ButtonInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ButtonInteractionHandler()
export class SupportTicketGuidePurposeButton implements IButtonInteractionHandler {
    readonly meta = {
        replyEphemeral: true,
        instantDeferInDebug: false,
    } satisfies ButtonMeta;

    constructor(
        @inject(dependencyTokens.supportTicketGuidePresenter)
        private readonly presenter: ISupportTicketGuidePresenter,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
    ) {}

    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ButtonInteraction>): Promise<void> {
        if (!interaction.inCachedGuild()) {
            return;
        }

        const translate = this.i18n.createTranslator(
            "supportTicketGuide",
            language,
        );

        await this.responder.update(
            interaction,
            this.presenter.buildPage({
                customId: interaction.customId,
                title: translate("purpose.embedTitle"),
                description: [
                    translate("purpose.supportTicketMainPurpose"),
                    translate("purpose.supportTicketConstraint"),
                ].join("\n\n"),
                author: interaction.user,
                color: interaction.member.displayColor,
                language,
            }),
        );
    }
}
