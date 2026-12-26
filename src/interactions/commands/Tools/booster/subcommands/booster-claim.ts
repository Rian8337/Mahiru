import { SubcommandInteractionHandler } from "@core/interactions/decorators";
import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import {
    BoosterClaimAvailability,
    type IBoosterRoleService,
} from "@services/booster/IBoosterRoleService";
import {
    SlashCommandSubcommandBuilder,
    type ChatInputCommandInteraction,
} from "discord.js";
import { inject } from "@dependencies/inject";

@SubcommandInteractionHandler()
export class BoosterClaimSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("claim")
        .setDescription(
            "Claim your booster role. As of now, only 20 boosters can claim their booster role.",
        );

    readonly meta = { cooldown: 10 } satisfies SubcommandMeta;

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

        const serverBoosterRole = interaction.guild.roles.premiumSubscriberRole;

        if (!serverBoosterRole) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    "I'm sorry, you cannot claim a booster role in this server as it does not have one set up!",
                ),
            });

            return;
        }

        const { member } = interaction;

        if (!member.premiumSince) {
            await this.responder.reply(interaction, {
                content: this.formatter.formatReject(
                    "I'm sorry, you cannot claim a booster role as you are not currently boosting the server!",
                ),
            });

            return;
        }

        await this.responder.deferReply(interaction);

        switch (await this.boosterRoleService.checkAvailability(member.id)) {
            case BoosterClaimAvailability.AlreadyClaimed:
                await this.responder.reply(interaction, {
                    content: this.formatter.formatReject(
                        "I'm sorry, you have already claimed your booster role!",
                    ),
                });

                return;

            case BoosterClaimAvailability.LimitReached:
                await this.responder.reply(interaction, {
                    content: this.formatter.formatReject(
                        "I'm sorry, the maximum number of booster roles have already been claimed!",
                    ),
                });

                return;

            case BoosterClaimAvailability.Ok:
                break;
        }

        // Put the new role on top of the nitro booster role so that it takes color/icon precedence over the nitro booster role.
        const role = await interaction.guild.roles.create({
            name: `${interaction.user.username}'s Booster Role`,
            position: serverBoosterRole.position + 1,
            reason: `Booster role claimed by ${interaction.user.tag} (${interaction.user.id})`,
        });

        await this.boosterRoleService.recordClaim(member.id, role.id);

        await member.roles.add(role, "Booster role claimed");

        await this.responder.reply(interaction, {
            content: this.formatter.formatAccept(
                "You have successfully claimed your booster role! Use other subcommands to manage its name, color, and icon.",
            ),
        });
    }
}
