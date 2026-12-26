import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import type { II18nService } from "@services/i18n/II18nService";
import {
    AccountRebindRejection,
    type IAccountRebindService,
} from "@services/tickets/IAccountRebindService";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";
import {
    ActionRowBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
} from "discord.js";
import { inject } from "@dependencies/inject";
import type {
    ITicketPresetProcessor,
    TicketPresetResult,
    TicketPresetSubmission,
} from "./ITicketPresetProcessor";

const rejectionKeys = {
    [AccountRebindRejection.PlayerNotFound]: "playerNotFound",
    [AccountRebindRejection.IncorrectEmail]: "incorrectEmail",
    [AccountRebindRejection.AccountNotBound]: "accountNotBound",
    [AccountRebindRejection.AlreadyBoundToUser]: "cannotRebindToSameAccount",
} as const satisfies Record<AccountRebindRejection, string>;

/**
 * The processor of the account rebind preset.
 */
@MultiInjectable(dependencyTokens.ticketPresetProcessor)
export class AccountRebindPresetProcessor implements ITicketPresetProcessor {
    readonly presetId = 1;

    constructor(
        @inject(dependencyTokens.accountRebindService)
        private readonly accountRebindService: IAccountRebindService,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
    ) {}

    buildModal(
        preset: DatabaseSupportTicketPreset,
        language: Language,
    ): ModalBuilder {
        const translate = this.i18n.createTranslator(
            "accountRebindPreset",
            language,
        );

        const inputs = [
            new TextInputBuilder()
                .setCustomId("username")
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMinLength(2)
                .setMaxLength(20)
                .setLabel(translate("usernameLabel")),
            new TextInputBuilder()
                .setCustomId("email")
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(100)
                .setPlaceholder(translate("emailPlaceholder"))
                .setLabel(translate("emailLabel")),
            new TextInputBuilder()
                .setCustomId("reason")
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true)
                .setMaxLength(1250)
                .setPlaceholder(translate("reasonPlaceholder"))
                .setLabel(translate("reasonLabel")),
        ];

        return new ModalBuilder()
            .setCustomId(`ticket-create-with-preset#${preset.id.toString()}`)
            .setTitle(preset.title)
            .addComponents(
                inputs.map((input) =>
                    new ActionRowBuilder<TextInputBuilder>().addComponents(
                        input,
                    ),
                ),
            );
    }

    async processSubmission({
        userId,
        language,
        fields,
    }: TicketPresetSubmission): Promise<TicketPresetResult> {
        const reason = fields.getTextInputValue("reason");

        const result = await this.accountRebindService.prepareTicket({
            userId,
            username: fields.getTextInputValue("username"),
            email: fields.getTextInputValue("email"),
            reason,
        });

        if ("ticket" in result) {
            return result;
        }

        return {
            rejection: this.i18n.translate(
                language,
                `accountRebindPreset:${rejectionKeys[result.rejection]}`,
                { reason },
            ),
        };
    }
}
