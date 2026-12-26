import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { inject } from "@dependencies/inject";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";
import { sendGateRejection } from "./sendGateRejection";

/**
 * Turns away an interaction that no handler is registered for.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class NotFoundStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    constructor(
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        if (context.target) {
            return PipelineStepResult.Continue;
        }

        await sendGateRejection(
            this.formatter,
            context.interaction,
            context.translate("commandNotFound"),
        );

        return PipelineStepResult.Stop;
    }
}
