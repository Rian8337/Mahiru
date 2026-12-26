import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { ButtonMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { ISupportTicketGuidePresenter } from "@discord/tickets/ISupportTicketGuidePresenter";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import { unorderedList, userMention, type ButtonInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@ButtonInteractionHandler()
export class SupportTicketGuideDosDontsButton implements IButtonInteractionHandler {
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
            "supportTicketGuide",
            language,
        );

        const [firstOwner, secondOwner] = this.config.botOwners.map((id) =>
            userMention(id),
        );

        const description = [
            translate("dosDonts.createTicketDosHeader"),
            unorderedList([
                translate("dosDonts.createTicketDos1"),
                translate("dosDonts.createTicketDos2"),
            ]),
            "",
            translate("dosDonts.createTicketDontsHeader"),
            unorderedList([
                translate("dosDonts.createTicketDonts1", {
                    firstOwner,
                    secondOwner,
                }),
                translate("dosDonts.createTicketDonts2"),
            ]),
        ].join("\n");

        await this.responder.update(
            interaction,
            this.presenter.buildPage({
                customId: interaction.customId,
                title: translate("dosDonts.embedTitle"),
                description,
                author: interaction.user,
                color: interaction.member.displayColor,
                language,
            }),
        );
    }
}
