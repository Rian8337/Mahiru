import type { ModalRepliableInteraction } from "@discord/ModalRepliableInteraction";
import type {
    InteractionEditReplyOptions,
    InteractionReplyOptions,
    InteractionResponse,
    Message,
    MessageComponentInteraction,
    ModalBuilder,
    RepliableInteraction,
} from "discord.js";

/**
 * Responds to interactions.
 *
 * Every method takes the interaction's current state into account, so a handler
 * can call them without checking whether the interaction was already responded
 * to.
 */
export interface IInteractionResponder {
    /**
     * Defers a reply to an interaction.
     *
     * Does nothing if the interaction was already deferred or replied to.
     *
     * @param interaction The interaction to defer.
     * @param ephemeral Whether the reply should be ephemeral. Defaults to the interaction's `ephemeral` property.
     * @param isComponentsV2 Whether to use the V2 components.
     * @returns The deferral, or `undefined` if the interaction was already deferred or replied to.
     */
    deferReply(
        interaction: RepliableInteraction,
        ephemeral?: boolean,
        isComponentsV2?: boolean,
    ): Promise<InteractionResponse | undefined>;

    /**
     * Defers an update to an interaction.
     *
     * Does nothing if the interaction was already deferred or replied to.
     *
     * @param interaction The interaction to defer.
     * @returns The deferral, or `undefined` if the interaction was already deferred or replied to.
     */
    deferUpdate(
        interaction: MessageComponentInteraction,
    ): Promise<InteractionResponse | undefined>;

    /**
     * Replies to an interaction.
     *
     * The reply is sent as an edit if the interaction was already deferred or
     * replied to. The `components` of the given options are set to an empty
     * array if they are absent.
     *
     * @param interaction The interaction to reply to.
     * @param reply The reply to send.
     * @param isComponentsV2 Whether to use the V2 components.
     * @returns The message of the reply.
     */
    reply(
        interaction: RepliableInteraction,
        reply: InteractionEditReplyOptions | InteractionReplyOptions,
        isComponentsV2?: boolean,
    ): Promise<Message>;

    /**
     * Sends an update response to an interaction.
     *
     * The response is sent as an edit if the interaction was already deferred or
     * replied to, without flags. If nothing was replied yet, it is sent as a new
     * reply instead, which does not change the message that the component is on;
     * that reply is ephemeral if the interaction is. The `components` of the
     * given options are set to an empty array if they are absent.
     *
     * @param interaction The interaction to update.
     * @param response The response to send.
     * @returns The message of the response.
     */
    update(
        interaction: MessageComponentInteraction,
        response: InteractionEditReplyOptions | InteractionReplyOptions,
    ): Promise<Message>;

    /**
     * Shows a modal in response to an interaction.
     *
     * @param interaction The interaction to respond to.
     * @param modal The modal to show.
     * @throws When the interaction was already deferred or replied to.
     */
    showModal(
        interaction: ModalRepliableInteraction,
        modal: ModalBuilder,
    ): Promise<void>;
}
