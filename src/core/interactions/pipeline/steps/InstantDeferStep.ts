import type { IInteractionResponder } from "@discord/IInteractionResponder";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IConfigService } from "@services/config/IConfigService";
import { inject } from "@dependencies/inject";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";

/**
 * In debug mode, defers the reply right away, because a slower connection
 * could otherwise miss Discord's deadline. A handler can opt out.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class InstantDeferStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    constructor(
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        if (!context.target) {
            throw new Error(
                "InstantDeferStep needs a target, so NotFoundStep must run before it.",
            );
        }

        if (this.config.isDebug && context.target.instantDeferInDebug) {
            await this.responder.deferReply(context.interaction);
        }

        return PipelineStepResult.Continue;
    }
}
