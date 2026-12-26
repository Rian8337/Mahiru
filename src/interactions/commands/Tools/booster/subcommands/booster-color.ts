import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { RoleColorType } from "@enums/interactions/RoleColorType";
import {
    BoosterColorRejection,
    type IBoosterRoleService,
} from "@services/booster/IBoosterRoleService";
import {
    GuildFeature,
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

const rejectionMessages: Record<BoosterColorRejection, string> = {
    [BoosterColorRejection.MissingSolidColor]:
        "I'm sorry, you must provide a color for solid color type!",
    [BoosterColorRejection.InvalidSolidColor]:
        "I'm sorry, the provided primary color is not a valid hex code!",
    [BoosterColorRejection.EnhancedColorsDisabled]:
        "I'm sorry, the server does not have Enhanced Role Colors enabled!",
    [BoosterColorRejection.MissingGradientColors]:
        "I'm sorry, you must provide both primary and secondary colors for gradient color type!",
    [BoosterColorRejection.InvalidGradientPrimaryColor]:
        "I'm sorry, the primary color is not a valid hex code!",
    [BoosterColorRejection.InvalidGradientSecondaryColor]:
        "I'm sorry, the secondary color is not a valid hex code!",
};

function parseRoleColorType(value: string): RoleColorType {
    const type = Object.values(RoleColorType).find((v) => v === value);

    if (!type) {
        throw new Error(`Unknown role color type "${value}"`);
    }

    return type;
}

@SubcommandInteractionHandler()
export class BoosterColorSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("color")
        .setDescription("Change your booster role's color.")
        .addStringOption((option) =>
            option
                .setName("type")
                .setDescription("The type of color to set.")
                .setRequired(true)
                .addChoices(
                    { name: "Solid", value: RoleColorType.Solid },
                    { name: "Gradient", value: RoleColorType.Gradient },
                    { name: "Holographic", value: RoleColorType.Holographic },
                ),
        )
        .addStringOption((option) =>
            option
                .setName("primarycolor")
                .setDescription(
                    "The primary color to set. Required for solid and gradient types.",
                ),
        )
        .addStringOption((option) =>
            option
                .setName("secondarycolor")
                .setDescription(
                    "The secondary color to set. Required for gradient type.",
                ),
        );

    readonly meta = {} satisfies SubcommandMeta;

    constructor(
        @inject(dependencyTokens.boosterRoleService)
        private readonly boosterRoleService: IBoosterRoleService,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async run({
        interaction,
    }: InteractionHandlerContext<ChatInputCommandInteraction>): Promise<void> {
        if (!interaction.inCachedGuild()) {
            return;
        }

        await this.responder.deferReply(interaction);

        const roleId = await this.boosterRoleService.getOwnedRoleId(
            interaction.user.id,
        );

        if (!roleId) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    "I'm sorry, you do not have a booster role!",
                ),
            });

            return;
        }

        const role = await interaction.guild.roles.fetch(roleId);

        if (!role) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    "I'm sorry, I could not find your booster role!",
                ),
            });

            return;
        }

        const validation = this.boosterRoleService.validateColor(
            parseRoleColorType(interaction.options.getString("type", true)),
            interaction.options.getString("primarycolor"),
            interaction.options.getString("secondarycolor"),
            interaction.guild.features.includes(
                GuildFeature.EnhancedRoleColors,
            ),
        );

        if (!validation.ok) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    rejectionMessages[validation.reason],
                ),
            });

            return;
        }

        await role.setColors(
            validation.colors,
            `Booster role color changed by ${interaction.user.tag} (${interaction.user.id})`,
        );

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                "Successfully changed the color of your booster role.",
            ),
        });
    }
}
