import type { Bot } from "@core/Bot";
import type { InteractionReplyOptions, Message } from "discord.js";
import { EventEmitter } from "node:events";

export interface FakePagedMessage {
    /**
     * The message that carries the paging buttons.
     */
    readonly message: Message;

    /**
     * A bot that emits no events.
     */
    readonly bot: Bot;

    /**
     * Presses a paging button, and waits until the page has changed.
     *
     * @param customId The custom ID of the button.
     * @returns What the message was edited to, as it was sent.
     */
    press(customId: string): Promise<InteractionReplyOptions>;
}

/**
 * Creates a fake message whose buttons can be pressed, for running the legacy
 * `MessageButtonCreator` for real.
 *
 * @returns The message, and what is needed to press its buttons.
 */
export function createFakePagedMessage(): FakePagedMessage {
    const collector = new EventEmitter();
    const message = { createMessageComponentCollector: () => collector };

    return {
        message: message as unknown as Message,
        bot: new EventEmitter() as unknown as Bot,
        press: async (customId) => {
            let edited: InteractionReplyOptions = {};

            const interaction = {
                customId,
                deferUpdate: () => Promise.resolve(),
                editReply: (options: InteractionReplyOptions) => {
                    // Serialized like a request, because the creator keeps
                    // changing the object.
                    edited = JSON.parse(JSON.stringify(options));

                    return Promise.resolve();
                },
            };

            for (const listener of collector.listeners("collect")) {
                await listener(interaction);
            }

            return edited;
        },
    };
}
