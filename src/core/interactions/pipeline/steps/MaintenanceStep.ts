import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IConfigService } from "@services/config/IConfigService";
import { inject } from "@dependencies/inject";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";
import { sendGateRejection } from "./sendGateRejection";

/**
 * Turns away everyone but bot owners while the bot is in maintenance mode, and
 * tells them why.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class MaintenanceStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    constructor(
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        if (!this.config.maintenance || context.isOwner) {
            return PipelineStepResult.Continue;
        }

        await sendGateRejection(
            this.formatter,
            context.interaction,
            context.translate("maintenanceMode", {
                reason: this.config.maintenanceReason,
            }),
        );

        return PipelineStepResult.Stop;
    }
}
