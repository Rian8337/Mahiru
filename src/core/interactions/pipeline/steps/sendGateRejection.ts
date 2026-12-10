import { MessageCreator } from "@utils/creators/MessageCreator";
import { MessageFlags } from "discord.js";
import type { PipelineInteraction } from "../InteractionPipelineContext";

// Gates reply to the interaction directly, as the legacy dispatchers did,
// instead of through the responder, because nothing has replied or deferred
// before a gate runs.
export async function sendGateRejection(
    interaction: PipelineInteraction,
    message: string,
): Promise<void> {
    await interaction.reply({
        content: MessageCreator.createReject(message),
        flags: MessageFlags.Ephemeral,
    });
}
