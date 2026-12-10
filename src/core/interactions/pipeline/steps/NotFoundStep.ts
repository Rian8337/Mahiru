import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";
import { sendGateRejection } from "./sendGateRejection";

/**
 * Turns away an interaction that no handler is registered for.
 */
@Injectable(dependencyTokens.interactionPipelineStep)
export class NotFoundStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        if (context.target) {
            return PipelineStepResult.Continue;
        }

        await sendGateRejection(
            context.interaction,
            context.translate("commandNotFound"),
        );

        return PipelineStepResult.Stop;
    }
}
