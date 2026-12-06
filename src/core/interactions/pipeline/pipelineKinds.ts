import { InteractionKind } from "../InteractionKind";

/**
 * Every kind of interaction that runs through the pipeline.
 */
export const allPipelineKinds: ReadonlySet<InteractionKind> = new Set([
    InteractionKind.ChatInput,
    InteractionKind.UserContextMenu,
    InteractionKind.MessageContextMenu,
    InteractionKind.Button,
    InteractionKind.ModalSubmit,
]);

/**
 * The kinds of interaction that are subject to cooldowns, which is every kind
 * that runs through the pipeline except modal submissions.
 */
export const cooldownPipelineKinds: ReadonlySet<InteractionKind> = new Set([
    InteractionKind.ChatInput,
    InteractionKind.UserContextMenu,
    InteractionKind.MessageContextMenu,
    InteractionKind.Button,
]);

/**
 * The kinds of interaction that are chat input commands.
 */
export const chatInputPipelineKinds: ReadonlySet<InteractionKind> = new Set([
    InteractionKind.ChatInput,
]);
