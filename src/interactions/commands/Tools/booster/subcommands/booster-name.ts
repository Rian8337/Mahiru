import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IBoosterRoleService } from "@services/booster/IBoosterRoleService";
import {
    inlineCode,
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class BoosterNameSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("name")
        .setDescription("Change your booster role's name.")
        .addStringOption((option) =>
            option
                .setName("name")
                .setDescription("The new name for your booster role.")
                .setRequired(true)
                .setMaxLength(100),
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

        const name = interaction.options.getString("name", true);

        await role.setName(
            name,
            `Booster role name changed by ${interaction.user.tag} (${interaction.user.id})`,
        );

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                `Successfully changed the name of your booster role to ${inlineCode(name)}.`,
            ),
        });
    }
}
