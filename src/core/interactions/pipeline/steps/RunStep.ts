import type { IDiscordGateway } from "@discord/IDiscordGateway";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { inject } from "@dependencies/inject";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";

/**
 * Runs the handler. If it throws, tells the user that the command failed and
 * reports the error to the Discord client's error handling.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class RunStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    constructor(
        @inject(dependencyTokens.interactionResponder)
        private readonly responder: IInteractionResponder,
        @inject(dependencyTokens.discordGateway)
        private readonly gateway: IDiscordGateway,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        if (!context.target) {
            throw new Error(
                "RunStep needs a target, so NotFoundStep must run before it.",
            );
        }

        try {
            await context.target.run({
                interaction: context.interaction,
                language: context.language,
            });
        } catch (e) {
            // The failure reply is started and not awaited, and the error is
            // reported right after, as the legacy dispatchers did. A failure of
            // the reply is reported on its own, and never blocks the report.
            this.responder
                .reply(context.interaction, {
                    content: this.formatter.formatReject(
                        context.translate("commandExecutionFailed"),
                    ),
                })
                .catch((replyError: unknown) => {
                    this.gateway.reportError(replyError);
                });

            this.gateway.reportError(e);

            return PipelineStepResult.Stop;
        }

        return PipelineStepResult.Continue;
    }
}
