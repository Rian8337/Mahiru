import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ICommandSettingsStore } from "@services/commands/ICommandSettingsStore";
import type { IConfigService } from "@services/config/IConfigService";
import { inject } from "@dependencies/inject";
import { InteractionKind } from "../../InteractionKind";
import { narrowToChatInput } from "../../routers/routerSupport";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";

/**
 * Decides whether the reply to the interaction is ephemeral, and records it in
 * `interaction.ephemeral`, which the responder reads.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class EphemeralStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    constructor(
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
        @inject(dependencyTokens.commandSettingsStore)
        private readonly commandSettings: ICommandSettingsStore,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        const { interaction, kind, target } = context;

        if (!target) {
            throw new Error(
                "EphemeralStep needs a target, so NotFoundStep must run before it.",
            );
        }

        if (kind === InteractionKind.ChatInput) {
            const chatInput = narrowToChatInput(interaction);

            chatInput.ephemeral =
                chatInput.inGuild() &&
                (target.replyEphemeral ||
                    this.config.maintenance ||
                    !this.commandSettings.isCommandEnabled(
                        chatInput.commandName,
                        chatInput.guildId,
                        chatInput.channelId,
                    ));
        } else {
            interaction.ephemeral =
                target.replyEphemeral || this.config.maintenance;
        }

        return PipelineStepResult.Continue;
    }
}
