import { getContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import {
    InteractionEditReplyOptions,
    InteractionReplyOptions,
    InteractionResponse,
    Message,
    MessageComponentInteraction,
    RepliableInteraction,
} from "discord.js";

/**
 * A helper for responding to interactions.
 */
export abstract class InteractionHelper {
    /**
     * Defers a reply to an interaction.
     *
     * @param interaction The interaction to defer.
     * @param ephemeral Whether the reply should be ephemeral. Defaults to the interaction's `ephemeral` property.
     * @param isComponentsV2 Whether to use the V2 components.
     */
    static async deferReply(
        interaction: RepliableInteraction,
        ephemeral?: boolean,
        isComponentsV2 = false,
    ): Promise<InteractionResponse | void> {
        return getContainer()
            .resolve(dependencyTokens.interactionResponder)
            .deferReply(interaction, ephemeral, isComponentsV2);
    }

    /**
     * Defers an update to an interaction.
     *
     * @param interaction The interaction to defer.
     */
    static async deferUpdate(
        interaction: MessageComponentInteraction,
    ): Promise<InteractionResponse | void> {
        return getContainer()
            .resolve(dependencyTokens.interactionResponder)
            .deferUpdate(interaction);
    }

    /**
     * Replies to an interaction.
     *
     * @param interaction The interaction to reply to.
     * @param reply The reply to send.
     * @param isComponentsV2 Whether to use the V2 components.
     * @returns The response of the interaction.
     */
    static async reply(
        interaction: RepliableInteraction,
        reply: InteractionEditReplyOptions | InteractionReplyOptions,
        isComponentsV2 = false,
    ): Promise<Message> {
        return getContainer()
            .resolve(dependencyTokens.interactionResponder)
            .reply(interaction, reply, isComponentsV2);
    }

    /**
     * Sends an update response to an interaction.
     *
     * @param interaction The interaction to update.
     * @param response The response to send.
     * @returns The response of the interaction.
     */
    static async update(
        interaction: MessageComponentInteraction,
        response: InteractionEditReplyOptions | InteractionReplyOptions,
    ): Promise<Message> {
        return getContainer()
            .resolve(dependencyTokens.interactionResponder)
            .update(interaction, response);
    }
}
