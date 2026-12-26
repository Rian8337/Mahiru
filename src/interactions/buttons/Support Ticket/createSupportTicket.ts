import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { ISupportTicketPresenter } from "@discord/tickets/ISupportTicketPresenter";
import type { II18nService } from "@services/i18n/II18nService";
import type { ButtonInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ButtonInteractionHandler()
export class CreateSupportTicketButton implements IButtonInteractionHandler {
    readonly meta = {
        cooldown: 300,
        instantDeferInDebug: false,
    } satisfies ButtonMeta;

    constructor(
        @inject(dependencyTokens.supportTicketPresenter)
        private readonly presenter: ISupportTicketPresenter,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
    ) {}

    async run({
        interaction,
        language,
    }: InteractionHandlerContext<ButtonInteraction>): Promise<void> {
        const translate = this.i18n.createTranslator(
            "createSupportTicket",
            language,
        );

        const modal = this.presenter.buildModal({
            customId: "ticket-create",
            modalTitle: translate("modalTitle"),
            titleLabel: translate("modalTitleLabel"),
            titlePlaceholder: translate("modalTitlePlaceholder"),
            descriptionLabel: translate("modalDescriptionLabel"),
            descriptionPlaceholder: translate("modalDescriptionPlaceholder"),
        });

        await this.responder.showModal(interaction, modal);
    }
}
