import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ModalRepliableInteraction } from "@structures/core/ModalRepliableInteraction";
import {
    InteractionEditReplyOptions,
    InteractionReplyOptions,
    InteractionResponse,
    Message,
    MessageComponentInteraction,
    MessageFlags,
    ModalBuilder,
    RepliableInteraction,
} from "discord.js";
import type { IInteractionResponder } from "./IInteractionResponder";

/**
 * An `IInteractionResponder` that responds through discord.js interactions.
 */
@Injectable(dependencyTokens.interactionResponder)
export class InteractionResponder implements IInteractionResponder {
    async deferReply(
        interaction: RepliableInteraction,
        ephemeral?: boolean,
        isComponentsV2 = false,
    ): Promise<InteractionResponse | undefined> {
        if (!interaction.deferred && !interaction.replied) {
            return interaction.deferReply({
                flags:
                    ephemeral || interaction.ephemeral
                        ? MessageFlags.Ephemeral |
                          (isComponentsV2 ? MessageFlags.IsComponentsV2 : 0)
                        : isComponentsV2
                          ? MessageFlags.IsComponentsV2
                          : undefined,
            });
        }
    }

    async deferUpdate(
        interaction: MessageComponentInteraction,
    ): Promise<InteractionResponse | undefined> {
        if (!interaction.deferred && !interaction.replied) {
            return interaction.deferUpdate();
        }
    }

    async reply(
        interaction: RepliableInteraction,
        reply: InteractionEditReplyOptions | InteractionReplyOptions,
        isComponentsV2 = false,
    ): Promise<Message> {
        // Reset message components
        reply.components ??= [];

        let message: Message;

        if (interaction.deferred || interaction.replied) {
            message = await interaction.editReply({
                ...reply,
                flags:
                    ((reply.flags ?? 0) as number) |
                    (isComponentsV2 ? MessageFlags.IsComponentsV2 : 0),
            });
        } else {
            const callback = await interaction.reply({
                ...reply,
                content: reply.content ?? undefined,
                flags:
                    ((reply.flags ?? 0) as number) |
                    (interaction.ephemeral
                        ? MessageFlags.Ephemeral |
                          (isComponentsV2 ? MessageFlags.IsComponentsV2 : 0)
                        : isComponentsV2
                          ? MessageFlags.IsComponentsV2
                          : 0),
                withResponse: true,
            });

            // Guaranteed to be non-null for initial interaction replies.
            // See https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-callback-interaction-callback-resource-object.
            message = callback.resource!.message!;
        }

        return message;
    }

    async update(
        interaction: MessageComponentInteraction,
        response: InteractionEditReplyOptions | InteractionReplyOptions,
    ): Promise<Message> {
        // Reset message components
        response.components ??= [];

        let message: Message;

        if (interaction.deferred || interaction.replied) {
            message = await interaction.editReply({
                ...response,
                flags: undefined,
            });
        } else {
            // This replies instead of updating the interaction's message.
            const callback = await interaction.reply({
                ...response,
                content: response.content ?? undefined,
                flags: interaction.ephemeral
                    ? MessageFlags.Ephemeral
                    : undefined,
                withResponse: true,
            });

            // Guaranteed to be non-null for initial interaction replies.
            // See https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-callback-interaction-callback-resource-object.
            message = callback.resource!.message!;
        }

        return message;
    }

    async showModal(
        interaction: ModalRepliableInteraction,
        modal: ModalBuilder,
    ) {
        await interaction.showModal(modal);
    }
}
