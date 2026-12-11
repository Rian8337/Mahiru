import { ChatInputInteractionHandler } from "@core/interactions/decorators";
import type { IChatInputInteractionHandler } from "@core/interactions/handlers";
import type { ChatInputMeta } from "@core/interactions/meta";
import { CommandCategory } from "@enums/core/CommandCategory";
import { ApplicationIntegrationType, SlashCommandBuilder } from "discord.js";

@ChatInputInteractionHandler()
export class BoosterCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("booster")
        .setDescription("Manages booster roles.")
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall);

    readonly meta = {
        category: CommandCategory.tools,
        examples: [],
        replyEphemeral: true,
    } satisfies ChatInputMeta;
}
