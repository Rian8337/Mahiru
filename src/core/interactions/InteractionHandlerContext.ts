import type { Language } from "@localization/base/Language";
import type { BaseInteraction } from "discord.js";

/**
 * What a handler receives when its interaction is run.
 */
export interface InteractionHandlerContext<
    TInteraction extends BaseInteraction,
> {
    /**
     * The interaction to handle.
     */
    readonly interaction: TInteraction;

    /**
     * The language to respond in.
     */
    readonly language: Language;
}
