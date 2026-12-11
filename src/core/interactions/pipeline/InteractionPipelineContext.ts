import type { Language } from "@localization/base/Language";
import type { Translator } from "@services/i18n/II18nService";
import type { AutocompleteInteraction, RepliableInteraction } from "discord.js";
import type { InteractionKind } from "../InteractionKind";
import type { ResolvedTarget } from "../ResolvedTarget";

/**
 * An interaction that runs through the pipeline.
 */
export type PipelineInteraction = Exclude<
    RepliableInteraction,
    AutocompleteInteraction
>;

/**
 * What the steps of the pipeline know about the interaction they run for.
 */
export interface InteractionPipelineContext {
    /**
     * The interaction that is being handled.
     */
    readonly interaction: PipelineInteraction;

    /**
     * The kind of the interaction. It is known even when no handler was found,
     * unlike `target`.
     */
    readonly kind: InteractionKind;

    /**
     * The handler that the interaction resolved to, or `undefined` if no
     * handler is registered for it.
     */
    readonly target: ResolvedTarget | undefined;

    /**
     * The language to reply to the interaction in.
     */
    readonly language: Language;

    /**
     * Whether a bot owner triggered the interaction.
     */
    readonly isOwner: boolean;

    /**
     * Translates the strings that the pipeline replies with into `language`.
     */
    readonly translate: Translator<"interactionPipeline">;
}
