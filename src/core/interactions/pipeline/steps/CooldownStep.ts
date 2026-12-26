import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type {
    ChannelCooldownKey,
    GlobalCooldownKey,
} from "@services/cooldowns/CooldownKey";
import type { ICommandSettingsStore } from "@services/commands/ICommandSettingsStore";
import type { ICooldownStore } from "@services/cooldowns/ICooldownStore";
import { inject } from "@dependencies/inject";
import { InteractionKind } from "../../InteractionKind";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { cooldownPipelineKinds } from "../pipelineKinds";
import { sendGateRejection } from "./sendGateRejection";

/**
 * Turns away a user who used a handler too recently, and otherwise starts the
 * handler's cooldown. Bot owners are never subject to cooldowns.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class CooldownStep implements IPipelineStep {
    readonly kinds = cooldownPipelineKinds;

    constructor(
        @inject(dependencyTokens.cooldownStore)
        private readonly cooldownStore: ICooldownStore,
        @inject(dependencyTokens.commandSettingsStore)
        private readonly commandSettings: ICommandSettingsStore,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        if (context.isOwner) {
            return PipelineStepResult.Continue;
        }

        return context.kind === InteractionKind.ChatInput
            ? this.startChatInputCooldown(context)
            : this.startGlobalCooldown(context);
    }

    // Buttons and context menus have a single key per user and handler.
    private async startGlobalCooldown(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        const { interaction } = context;
        const target = this.requireTarget(context);

        const key: GlobalCooldownKey = `${interaction.user.id}:${target.logName}`;

        if (this.cooldownStore.isActive(key)) {
            await this.rejectForCooldown(context);

            return PipelineStepResult.Stop;
        }

        this.cooldownStore.activate(
            key,
            Math.max(
                target.cooldownSeconds,
                this.commandSettings.globalCooldown,
            ),
        );

        return PipelineStepResult.Continue;
    }

    // Chat input commands have a channel key and a global key per user and
    // command, and set whichever one the larger cooldown belongs to.
    private async startChatInputCooldown(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        const { interaction } = context;
        const target = this.requireTarget(context);
        const commandName = target.logName;

        const channelKey: ChannelCooldownKey = `${interaction.user.id}:${interaction.channelId}:${commandName}`;
        const globalKey: GlobalCooldownKey = `${interaction.user.id}:${commandName}`;

        if (
            this.cooldownStore.isActive(channelKey) ||
            this.cooldownStore.isActive(globalKey)
        ) {
            await this.rejectForCooldown(context);

            return PipelineStepResult.Stop;
        }

        const channelCooldown = Math.max(
            // The handler's own cooldown, merged across the command, group and subcommand
            target.cooldownSeconds,
            // Guild command cooldown
            (interaction.guildId === null
                ? undefined
                : this.commandSettings.getGuildCommandCooldown(
                      interaction.guildId,
                      commandName,
                  )) ?? 0,
            // Channel command cooldown
            (interaction.channelId === null
                ? undefined
                : this.commandSettings.getChannelCommandCooldown(
                      interaction.channelId,
                      commandName,
                  )) ?? 0,
        );

        const globalCooldown = Math.max(
            // Global command cooldown
            this.commandSettings.getGlobalCommandCooldown(commandName) ?? 0,
            // Global cooldown
            this.commandSettings.globalCooldown,
        );

        // A disabled command has a cooldown of -1, which never wins the maxima above.
        this.cooldownStore.activate(
            globalCooldown > channelCooldown ||
                (globalCooldown === channelCooldown &&
                    (this.commandSettings.getGlobalCommandCooldown(
                        commandName,
                    ) ||
                        this.commandSettings.globalCooldown))
                ? globalKey
                : channelKey,
            Math.max(channelCooldown, globalCooldown),
        );

        return PipelineStepResult.Continue;
    }

    private async rejectForCooldown(context: InteractionPipelineContext) {
        await sendGateRejection(
            this.formatter,
            context.interaction,
            context.translate("commandInCooldown"),
        );
    }

    private requireTarget(context: InteractionPipelineContext) {
        if (!context.target) {
            throw new Error(
                "CooldownStep needs a target, so NotFoundStep must run before it.",
            );
        }

        return context.target;
    }
}
