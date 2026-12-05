import type { Bot } from "@core/Bot";
import type { BotInteractions } from "@structures/core/BotInteractions";
import { Collection } from "discord.js";
import { createStrictProxy } from "./createStrictProxy";

/**
 * Creates empty legacy interaction collections, as a new bot has them.
 *
 * @returns The collections.
 */
export function createEmptyBotInteractions(): BotInteractions {
    return {
        autocomplete: new Collection(),
        button: new Collection(),
        chatInput: new Collection(),
        contextMenu: { message: new Collection(), user: new Collection() },
        modalSubmit: new Collection(),
    };
}

/**
 * Creates a fake bot that only has the legacy interaction collections.
 *
 * Reading anything else throws.
 *
 * @param interactions The collections of the bot. Defaults to empty ones.
 * @returns The fake bot, typed as a `Bot`.
 */
export function createFakeBot(
    interactions: BotInteractions = createEmptyBotInteractions(),
): Bot {
    // The members are only those the interaction registry and loader read, so
    // the fake is not a full `Bot`.
    return createStrictProxy("Fake bot", { interactions }) as unknown as Bot;
}
