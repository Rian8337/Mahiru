import type { InteractionKind } from "../InteractionKind";
import type { InteractionPipelineContext } from "./InteractionPipelineContext";

/**
 * What a step tells the pipeline to do after it ran.
 */
export enum PipelineStepResult {
    /**
     * Runs the next step.
     */
    Continue = "continue",

    /**
     * Ends the pipeline. The step has already done whatever the user needs to
     * see, such as replying with a rejection, because the pipeline sends
     * nothing further.
     */
    Stop = "stop",
}

/**
 * One stage in the handling of an interaction, such as a gate that may reject
 * the interaction or the stage that runs its handler.
 */
export interface IPipelineStep {
    /**
     * The kinds of interaction that the step applies to. The pipeline skips the
     * step for any other kind.
     */
    readonly kinds: ReadonlySet<InteractionKind>;

    /**
     * Performs the step.
     *
     * @param context The interaction and what is known about it.
     * @returns `PipelineStepResult.Stop` if the step ended the handling of the interaction, usually by replying to it, or `PipelineStepResult.Continue` to go on to the next step.
     */
    execute(context: InteractionPipelineContext): Promise<PipelineStepResult>;
}
