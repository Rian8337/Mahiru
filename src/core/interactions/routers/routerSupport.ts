import {
    ApplicationIntegrationType,
    InteractionContextType,
    type BaseInteraction,
    type ButtonInteraction,
    type ChatInputCommandInteraction,
    type MessageContextMenuCommandInteraction,
    type ModalSubmitInteraction,
    type UserContextMenuCommandInteraction,
} from "discord.js";

import type { InteractionHandlerContext } from "../InteractionHandlerContext";

// The parts of a handler's metadata, or of a legacy handler's config, that
// combine across a chain.
export interface RunMeta {
    readonly cooldown?: number;
    readonly replyEphemeral?: boolean;
    readonly instantDeferInDebug?: boolean;
}

export const defaultContexts = [
    InteractionContextType.Guild,
    InteractionContextType.BotDM,
    InteractionContextType.PrivateChannel,
];

export const defaultIntegrationTypes = [
    ApplicationIntegrationType.GuildInstall,
    ApplicationIntegrationType.UserInstall,
];

export function mergeMeta(metas: readonly RunMeta[]) {
    return {
        cooldownSeconds: Math.max(
            0,
            ...metas.map((meta) => meta.cooldown ?? 0),
        ),
        replyEphemeral: metas.some((meta) => meta.replyEphemeral === true),
        instantDeferInDebug: metas.every(
            (meta) => meta.instantDeferInDebug !== false,
        ),
    };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

export function hasMembers(
    value: unknown,
    members: readonly string[],
    functions: readonly string[] = [],
): value is Record<string, unknown> {
    return (
        isRecord(value) &&
        members.every((member) => member in value) &&
        functions.every((name) => typeof value[name] === "function")
    );
}

export function describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

export function describeDuplicate(description: string, name: string): string {
    return `${description} "${name}" is registered by both a legacy handler and a class-based one.`;
}

export function describeIncompleteHandler(
    file: string,
    kindName: string,
): string {
    return `${file} contains a ${kindName} handler class that does not have the members of its interface.`;
}

export function narrowToChatInput(
    interaction: BaseInteraction,
): ChatInputCommandInteraction {
    if (!interaction.isChatInputCommand()) {
        throw new TypeError("The interaction is not a chat input command.");
    }

    return interaction;
}

export function narrowToUserContextMenu(
    interaction: BaseInteraction,
): UserContextMenuCommandInteraction {
    if (!interaction.isUserContextMenuCommand()) {
        throw new TypeError(
            "The interaction is not a user context menu command.",
        );
    }

    return interaction;
}

export function narrowToMessageContextMenu(
    interaction: BaseInteraction,
): MessageContextMenuCommandInteraction {
    if (!interaction.isMessageContextMenuCommand()) {
        throw new TypeError(
            "The interaction is not a message context menu command.",
        );
    }

    return interaction;
}

export function narrowToButton(
    interaction: BaseInteraction,
): ButtonInteraction {
    if (!interaction.isButton()) {
        throw new TypeError("The interaction is not a button press.");
    }

    return interaction;
}

export function narrowToModalSubmit(
    interaction: BaseInteraction,
): ModalSubmitInteraction {
    if (!interaction.isModalSubmit()) {
        throw new TypeError("The interaction is not a modal submission.");
    }

    return interaction;
}

// The one place where a router builds the context of a class-based handler: the
// context that the pipeline gave the target, with its interaction narrowed to
// the kind the handler handles. Everything else in the context is kept as it is.
export function narrowContext<TInteraction extends BaseInteraction>(
    context: InteractionHandlerContext<BaseInteraction>,
    narrow: (interaction: BaseInteraction) => TInteraction,
): InteractionHandlerContext<TInteraction> {
    return { ...context, interaction: narrow(context.interaction) };
}
