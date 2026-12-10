import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { Language } from "@localization/base/Language";
import type { BaseInteraction } from "discord.js";

/**
 * Creates the context that a handler receives when it is run.
 *
 * @param interaction The interaction to handle.
 * @param language The language to respond in. Defaults to English.
 * @returns The context.
 */
export function createFakeHandlerContext<TInteraction extends BaseInteraction>(
    interaction: TInteraction,
    language: Language = "en",
): InteractionHandlerContext<TInteraction> {
    return { interaction, language };
}
