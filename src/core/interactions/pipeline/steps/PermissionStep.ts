import type { Permission } from "@core/interactions/Permission";
import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { PermissionResolvable } from "discord.js";
import { CommandHelper } from "@utils/helpers/CommandHelper";
import { PermissionHelper } from "@utils/helpers/PermissionHelper";
import { inject } from "@dependencies/inject";
import type { InteractionPipelineContext } from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { chatInputPipelineKinds } from "../pipelineKinds";
import { sendGateRejection } from "./sendGateRejection";

/**
 * Turns away a user who lacks the permissions that a chat input command itself
 * requires. The permissions of its subcommand group and subcommand are checked
 * when the command runs.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class PermissionStep implements IPipelineStep {
    readonly kinds = chatInputPipelineKinds;

    constructor(
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        const permissions = context.target?.topLevelPermissions;

        if (!permissions || this.hasRequiredPermissions(context, permissions)) {
            return PipelineStepResult.Continue;
        }

        await sendGateRejection(
            this.formatter,
            context.interaction,
            `${context.translate("noPermissionToExecuteCommand")} ${context.translate(
                "requiredPermissions",
                {
                    permissions:
                        PermissionHelper.getPermissionString(permissions),
                },
            )}`,
        );

        return PipelineStepResult.Stop;
    }

    // This is `CommandHelper.userFulfillsCommandPermission`, except that bot
    // owners come from the context instead of the static `Config`. The first
    // `BotOwner` or `Special` entry decides, whatever else is listed.
    private hasRequiredPermissions(
        context: InteractionPipelineContext,
        permissions: Permission[],
    ): boolean {
        for (const permission of permissions) {
            switch (permission) {
                case "BotOwner":
                    return context.isOwner;

                case "Special":
                    return true;
            }
        }

        return CommandHelper.checkPermission(
            context.interaction,
            ...(permissions as PermissionResolvable[]),
        );
    }
}
