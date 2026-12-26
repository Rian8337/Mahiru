import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IBoosterRoleService } from "@services/booster/IBoosterRoleService";
import {
    GuildFeature,
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class BoosterIconSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("icon")
        .setDescription("Change your booster role's icon to a server emoji.")
        .addStringOption((option) =>
            option
                .setName("emoji")
                .setDescription(
                    "The name of the server emoji to set as the icon.",
                )
                .setAutocomplete(true),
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

        if (!interaction.guild.features.includes(GuildFeature.RoleIcons)) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    "I'm sorry, this server does not have the Role Icons feature enabled!",
                ),
            });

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

        const emoji = await interaction.guild.emojis
            .fetch(interaction.options.getString("emoji", true))
            .catch(() => null);

        if (!emoji) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    "I'm sorry, I could not find the emoji you provided!",
                ),
            });

            return;
        }

        await role.setIcon(
            emoji,
            `Booster role icon changed by ${interaction.user.tag} (${interaction.user.id})`,
        );

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                "Successfully changed the icon of your booster role!",
            ),
        });
    }
}
