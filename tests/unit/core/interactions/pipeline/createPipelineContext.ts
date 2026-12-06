import { InteractionKind } from "@core/interactions/InteractionKind";
import type {
    InteractionContext,
    PipelineInteraction,
} from "@core/interactions/pipeline/InteractionContext";
import type { ResolvedTarget } from "@core/interactions/ResolvedTarget";
import { useContainer } from "@dependencies/container";
import type { Language } from "@localization/base/Language";
import type { IConfigService } from "@services/config/IConfigService";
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
import { createTestContainer } from "@test/setup/createTestContainer";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { MessageFlags } from "discord.js";
import { container } from "tsyringe";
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

export interface PipelineContextOptions {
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
export function createPipelineContext({
    interaction,
    kind = inferKind(interaction),
    target,
    language = "en",
    isOwner = false,
}: PipelineContextOptions): InteractionContext {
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
 * Makes everything that reads `Config` statically, such as `MessageCreator`
 * (which picks its emoji by debug mode), read the given config until the scope
 * is disposed.
 *
 * Use it with `await using`, and pass the same config to the step under test.
 *
 * @param config The config that the code under test should see.
 * @returns The scope, which restores the real container when disposed.
 */
export async function createPipelineScope(
    config: IConfigService,
): Promise<AsyncDisposable> {
    const testContainer = await createTestContainer({
        instances: { config },
    });

    useContainer(testContainer);

    return {
        [Symbol.asyncDispose]: async () => {
            useContainer(container);
            await testContainer[Symbol.asyncDispose]();
        },
    };
}

/**
 * Asserts that a gate answered an interaction with an ephemeral rejection
 * through `interaction.reply`, and with nothing else.
 *
 * Call it inside the scope of `createPipelineScope` so the message is decorated
 * like the step decorated it.
 *
 * @param interaction The interaction that the gate ran on.
 * @param text The text of the rejection, before the reject decoration.
 */
export function expectGateRejection(
    interaction: PipelineInteraction,
    text: string,
): void {
    expect(interaction.reply).toHaveBeenCalledTimes(1);
    expect(interaction.reply).toHaveBeenCalledWith({
        content: MessageCreator.createReject(text),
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
