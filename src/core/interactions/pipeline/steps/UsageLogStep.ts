import { MultiInjectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ILogger } from "@services/logging/ILogger";
import type {
    CacheType,
    ChatInputCommandInteraction,
    CommandInteractionOption,
} from "discord.js";
import { inject } from "@dependencies/inject";
import { InteractionKind } from "../../InteractionKind";
import { narrowToChatInput } from "../../routers/routerSupport";
import type {
    InteractionPipelineContext,
    PipelineInteraction,
} from "../InteractionPipelineContext";
import { PipelineStepResult } from "../IPipelineStep";
import type { IPipelineStep } from "../IPipelineStep";
import { allPipelineKinds } from "../pipelineKinds";

const logPrefixes: ReadonlyMap<InteractionKind, string> = new Map([
    [InteractionKind.ChatInput, "Slash"],
    [InteractionKind.Button, "Button"],
    [InteractionKind.UserContextMenu, "Context Menu"],
    [InteractionKind.MessageContextMenu, "Context Menu"],
    [InteractionKind.ModalSubmit, "Modal"],
]);

/**
 * Logs who used which handler, and where. For a chat input command, the log
 * also has the subcommand group, the subcommand and the options.
 */
@MultiInjectable(dependencyTokens.interactionPipelineStep)
export class UsageLogStep implements IPipelineStep {
    readonly kinds = allPipelineKinds;

    constructor(
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    async execute(
        context: InteractionPipelineContext,
    ): Promise<PipelineStepResult> {
        const { interaction, kind, target } = context;

        if (!target) {
            throw new Error(
                "UsageLogStep needs a target, so NotFoundStep must run before it.",
            );
        }

        const prefix = logPrefixes.get(kind);

        if (prefix === undefined) {
            throw new RangeError(
                `UsageLogStep does not log ${InteractionKind[kind]} interactions.`,
            );
        }

        let message = `${prefix}: ${interaction.user.tag}${this.describeChannel(interaction)}: ${target.logName}`;

        if (kind === InteractionKind.ChatInput) {
            message += this.describeChatInputArguments(
                narrowToChatInput(interaction),
            );
        }

        this.logger.info(message);

        return PipelineStepResult.Continue;
    }

    private describeChannel(interaction: PipelineInteraction): string {
        if (interaction.channel === null) {
            return "";
        }

        return interaction.channel.isDMBased()
            ? " (DM)"
            : ` (#${interaction.channel.name})`;
    }

    // The options follow after a space even when there are none, so the line
    // of a command without options ends in a space.
    private describeChatInputArguments(
        interaction: ChatInputCommandInteraction,
    ): string {
        const group = interaction.options.getSubcommandGroup(false);
        const subcommand = interaction.options.getSubcommand(false);

        let message = "";

        if (group) {
            message += ` ${group}`;
        }

        if (subcommand) {
            message += ` ${subcommand}`;
        }

        let usedOptions: readonly CommandInteractionOption<CacheType>[];

        if (group) {
            usedOptions = interaction.options.data[0].options![0].options ?? [];
        } else if (subcommand) {
            usedOptions = interaction.options.data[0].options ?? [];
        } else {
            usedOptions = interaction.options.data;
        }

        const options = usedOptions
            .map((option) => {
                let text = `${option.name}:`;

                // An option with a falsy value, such as 0 or false, logs as its name alone.
                switch (true) {
                    case !!option.channel:
                        text += `#${option.channel?.name}`;
                        break;
                    case !!option.user:
                        text += `@${option.user?.tag}`;
                        break;
                    case !!option.role:
                        text += `@${option.role?.name}`;
                        break;
                    case !!option.value:
                        text += option.value;
                        break;
                }

                return text;
            })
            .join(" ");

        return `${message} ${options}`;
    }
}
