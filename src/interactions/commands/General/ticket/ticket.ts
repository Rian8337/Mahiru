import { ChatInputInteractionHandler } from "@core/interactions/decorators";
import type { IChatInputInteractionHandler } from "@core/interactions/handlers";
import type { ChatInputMeta } from "@core/interactions/meta";
import { CommandCategory } from "@enums/core/CommandCategory";
import { InteractionContextType, SlashCommandBuilder } from "discord.js";

@ChatInputInteractionHandler()
export class TicketCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("ticket")
        .setDescription("Primary interface of the ticket system.")
        .setContexts(InteractionContextType.Guild);

    readonly meta = {
        category: CommandCategory.general,
        examples: [],
        replyEphemeral: true,
    } satisfies ChatInputMeta;
}
