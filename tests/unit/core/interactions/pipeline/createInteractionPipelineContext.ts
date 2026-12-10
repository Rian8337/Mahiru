import { InteractionKind } from "@core/interactions/InteractionKind";
import type {
    InteractionPipelineContext,
    PipelineInteraction,
} from "@core/interactions/pipeline/InteractionPipelineContext";
import type { ResolvedTarget } from "@core/interactions/ResolvedTarget";
import type { Language } from "@localization/base/Language";
import { MessageFormatter } from "@discord/MessageFormatter";
import { I18nService } from "@services/i18n/I18nService";
import {
    createFakeButton,
    createFakeChatInput,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeModal,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import { buildTestConfig } from "@test/setup/testConfig";
import { MessageFlags } from "discord.js";
import { expect, vi, type Mocked } from "vitest";

/**
 * What a fake target can be told to look like. Anything left out gets a
 * default: a chat input command named `ping` with no cooldown, no ephemeral
 * replies, and instant deferral in debug mode.
 */
export type FakeTargetOverrides = Partial<Omit<ResolvedTarget, "run">>;

/**
 * Creates a resolved target whose `run` is a mock that resolves to nothing.
 *
 * @param overrides What to change from the defaults.
 * @returns The fake target. Change what `run` does through `target.run`.
 */
export function createFakeTarget(
    overrides: FakeTargetOverrides = {},
): Mocked<ResolvedTarget> {
    return {
        kind: InteractionKind.ChatInput,
        logName: "ping",
        cooldownSeconds: 0,
        replyEphemeral: false,
        instantDeferInDebug: true,
        ...overrides,
        run: vi.fn(async () => undefined),
    };
}

export interface InteractionPipelineContextOptions {
    /**
     * The interaction that the pipeline is running for.
     */
    readonly interaction: PipelineInteraction;

    /**
     * The kind of the interaction. Defaults to the kind that the interaction's
     * type guards report.
     */
    readonly kind?: InteractionKind;

    /**
     * The target that the interaction resolved to. Omit it for a default fake
     * target of the context's kind, or pass `null` for an interaction that
     * resolved to no handler.
     */
    readonly target?: ResolvedTarget | null;

    /**
     * The language of the context. Defaults to English.
     */
    readonly language?: Language;

    /**
     * Whether a bot owner triggered the interaction. Defaults to `false`.
     */
    readonly isOwner?: boolean;
}

function inferKind(interaction: PipelineInteraction): InteractionKind {
    if (interaction.isChatInputCommand()) {
        return InteractionKind.ChatInput;
    }

    if (interaction.isUserContextMenuCommand()) {
        return InteractionKind.UserContextMenu;
    }

    if (interaction.isMessageContextMenuCommand()) {
        return InteractionKind.MessageContextMenu;
    }

    if (interaction.isButton()) {
        return InteractionKind.Button;
    }

    if (interaction.isModalSubmit()) {
        return InteractionKind.ModalSubmit;
    }

    throw new TypeError("The interaction is not one that the pipeline runs.");
}

/**
 * Builds the context that the dispatcher would build for an interaction, so a
 * step can be run on its own.
 *
 * The context's translator is the real one, backed by the bundled `interactionPipeline`
 * resources, so tests see the strings that users see.
 *
 * @param options The interaction, and what to change from the defaults.
 * @returns The context.
 */
export function createInteractionPipelineContext({
    interaction,
    kind = inferKind(interaction),
    target,
    language = "en",
    isOwner = false,
}: InteractionPipelineContextOptions): InteractionPipelineContext {
    return {
        interaction,
        kind,
        target:
            target === null
                ? undefined
                : (target ?? createFakeTarget({ kind })),
        language,
        isOwner,
        translate: new I18nService().createTranslator(
            "interactionPipeline",
            language,
        ),
    };
}

/**
 * Asserts that a gate answered an interaction with an ephemeral rejection
 * through `interaction.reply`, and with nothing else.
 *
 * @param interaction The interaction that the gate ran on.
 * @param text The text of the rejection, before the reject decoration.
 * @param isDebug Whether the gate ran in debug mode, which changes the emoji
 * that decorates the rejection. Defaults to production.
 */
export function expectGateRejection(
    interaction: PipelineInteraction,
    text: string,
    isDebug = false,
): void {
    expect(interaction.reply).toHaveBeenCalledTimes(1);
    expect(interaction.reply).toHaveBeenCalledWith({
        content: new MessageFormatter(buildTestConfig(isDebug)).formatReject(
            text,
        ),
        flags: MessageFlags.Ephemeral,
    });
}

/**
 * A factory for each kind of interaction that the pipeline runs, labelled for
 * `it.each`. Each call builds a fresh interaction, since the fakes remember
 * whether they were replied to.
 */
export const pipelineInteractionFactories: readonly (readonly [
    label: string,
    create: () => PipelineInteraction,
])[] = [
    ["chat input", () => createFakeChatInput({ commandName: "ping" })],
    [
        "user context menu",
        () =>
            createFakeUserContextMenu({
                commandName: "Report",
                targetUser: createFakeUser({ id: "target" }),
            }),
    ],
    [
        "message context menu",
        () =>
            createFakeMessageContextMenu({
                commandName: "Report",
                targetMessage: createFakeMessage(),
            }),
    ],
    ["button", () => createFakeButton({ customId: "vote#1" })],
    ["modal submit", () => createFakeModal({ customId: "form#1", fields: {} })],
];
