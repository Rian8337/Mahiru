import { InteractionDispatcher } from "@core/interactions/InteractionDispatcher";
import { InteractionKind } from "@core/interactions/InteractionKind";
import type {
    IInteractionLookup,
    IInteractionRegistry,
} from "@core/interactions/IInteractionRegistry";
import {
    PipelineStepResult,
    type IPipelineStep,
} from "@core/interactions/pipeline/IPipelineStep";
import { pipelineStepOrder } from "@core/interactions/pipeline/pipelineStepOrder";
import { CooldownStep } from "@core/interactions/pipeline/steps/CooldownStep";
import { DebugGateStep } from "@core/interactions/pipeline/steps/DebugGateStep";
import { NotFoundStep } from "@core/interactions/pipeline/steps/NotFoundStep";
import { PermissionStep } from "@core/interactions/pipeline/steps/PermissionStep";
import { RunStep } from "@core/interactions/pipeline/steps/RunStep";
import { useContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import type { ILocaleService } from "@services/locale/ILocaleService";
import { I18nService } from "@services/i18n/I18nService";
import {
    createEmptyBotInteractions,
    createFakeAutocomplete,
    createFakeBot,
    createFakeButton,
    createFakeChannel,
    createFakeChatInput,
    createFakeDiscordGateway,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeModal,
    createFakeResponder,
    createFakeStringSelectMenu,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { buildTestConfig, testConfig } from "@test/setup/testConfig";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { CacheManager } from "@utils/managers/CacheManager";
import { MessageFlags } from "discord.js";
import { container } from "tsyringe";
import { afterEach, describe, expect, it, vi, type Mocked } from "vitest";
import { createFakeTarget } from "./pipeline/createInteractionPipelineContext";
import {
    createLegacyButton,
    createLegacyCommand,
} from "./routers/handlerFactories";

const ownerId = testConfig.botOwners[0];

function createFakeLookup(): Mocked<IInteractionLookup> {
    return {
        resolve: vi.fn(() => undefined),
        resolveAutocomplete: vi.fn(() => undefined),
        getApplicationCommandJSON: vi.fn(() => undefined),
    };
}

function createFakeLocaleService(): Mocked<ILocaleService> {
    return { getLanguageForInteraction: vi.fn(() => "en") };
}

// The registered steps are the real ones. `spyOnSteps` swaps what they do
// when a test is about the dispatcher's own behaviour.
async function createHarness({ isDebug = false } = {}) {
    const config = buildTestConfig(isDebug);
    const gateway = createFakeDiscordGateway();
    const responder = createFakeResponder();
    const lookup = createFakeLookup();
    const localeService = createFakeLocaleService();

    const testContainer = await createTestContainer({
        instances: { config },
        overrides: (child) => {
            child.registerInstance(dependencyTokens.discordGateway, gateway);
            child.registerInstance(
                dependencyTokens.interactionResponder,
                responder,
            );
        },
    });

    // The rejection messages read `Config`, which resolves from the current container.
    useContainer(testContainer);

    const steps = testContainer.resolveAll(
        dependencyTokens.interactionPipelineStep,
    );

    return {
        config,
        gateway,
        responder,
        lookup,
        localeService,
        steps,
        createDispatcher: (stepsToUse: readonly IPipelineStep[] = steps) =>
            new InteractionDispatcher(
                lookup,
                [...stepsToUse],
                config,
                localeService,
                new I18nService(),
                gateway,
            ),
        [Symbol.asyncDispose]: async () => {
            useContainer(container);
            await testContainer[Symbol.asyncDispose]();
        },
    };
}

type StepClass = (typeof pipelineStepOrder)[number];

function findStepClass(step: IPipelineStep): StepClass {
    const found = pipelineStepOrder.find(
        (stepClass) => step instanceof stepClass,
    );

    if (found === undefined) {
        throw new Error("The step is not one of pipelineStepOrder.");
    }

    return found;
}

// Makes every step record that it ran, and continue, unless `results` says otherwise.
function spyOnSteps(
    steps: readonly IPipelineStep[],
    results: ReadonlyMap<StepClass, PipelineStepResult> = new Map(),
) {
    const ran: StepClass[] = [];

    for (const step of steps) {
        const stepClass = findStepClass(step);

        vi.spyOn(step, "execute").mockImplementation(async () => {
            ran.push(stepClass);

            return results.get(stepClass) ?? PipelineStepResult.Continue;
        });
    }

    return ran;
}

function findStep<T extends IPipelineStep>(
    steps: readonly IPipelineStep[],
    stepClass: abstract new (...args: never[]) => T,
): T {
    const found = steps.find((step): step is T => step instanceof stepClass);

    if (found === undefined) {
        throw new Error(`No ${stepClass.name} was registered.`);
    }

    return found;
}

afterEach(() => {
    CacheManager.exemptedButtonCustomIds.clear();
});

describe("InteractionDispatcher", () => {
    describe("constructing", () => {
        it("accepts the steps in any order", async () => {
            await using harness = await createHarness();

            expect(() =>
                harness.createDispatcher([...harness.steps].reverse()),
            ).not.toThrow();
        });

        it("throws when a step of the order is missing", async () => {
            await using harness = await createHarness();

            const steps = harness.steps.filter(
                (step) => !(step instanceof RunStep),
            );

            expect(() => harness.createDispatcher(steps)).toThrow(
                /missing: RunStep/i,
            );
        });

        it("throws when a step is not in the order", async () => {
            await using harness = await createHarness();

            class ExtraStep implements IPipelineStep {
                readonly kinds = new Set<InteractionKind>();

                async execute() {
                    return PipelineStepResult.Continue;
                }
            }

            expect(() =>
                harness.createDispatcher([...harness.steps, new ExtraStep()]),
            ).toThrow(/unexpected: ExtraStep/i);
        });

        it("throws when a step is registered twice", async () => {
            await using harness = await createHarness();

            expect(() =>
                harness.createDispatcher([
                    ...harness.steps,
                    findStep(harness.steps, DebugGateStep),
                ]),
            ).toThrow(/duplicated: DebugGateStep/i);
        });
    });

    describe("running the steps", () => {
        it("runs the steps in the order of pipelineStepOrder, whatever order they were registered in", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);

            harness.lookup.resolve.mockReturnValue(createFakeTarget());

            await harness
                .createDispatcher([...harness.steps].reverse())
                .dispatch(createFakeChatInput({ commandName: "ping" }));

            expect(ran).toEqual([...pipelineStepOrder]);
        });

        it("stops at the first step that returns stop", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(
                harness.steps,
                new Map([[NotFoundStep, PipelineStepResult.Stop]]),
            );

            await harness
                .createDispatcher()
                .dispatch(createFakeChatInput({ commandName: "ping" }));

            expect(ran).toEqual([DebugGateStep, NotFoundStep]);
        });

        it("skips steps whose kinds exclude the interaction", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);

            harness.lookup.resolve.mockReturnValue(
                createFakeTarget({ kind: InteractionKind.ModalSubmit }),
            );

            await harness
                .createDispatcher()
                .dispatch(createFakeModal({ customId: "form#1", fields: {} }));

            // Cooldowns skip modal submissions, and permissions only apply to chat input commands.
            expect(ran).not.toContain(CooldownStep);
            expect(ran).not.toContain(PermissionStep);
            expect(ran).toContain(RunStep);
        });

        it("builds the context before the first step", async () => {
            await using harness = await createHarness();
            const target = createFakeTarget();
            const interaction = createFakeChatInput({
                commandName: "ping",
                user: createFakeUser({ id: ownerId }),
            });
            const debugGate = findStep(harness.steps, DebugGateStep);

            spyOnSteps(harness.steps);
            harness.lookup.resolve.mockReturnValue(target);
            harness.localeService.getLanguageForInteraction.mockReturnValue(
                "kr",
            );

            await harness.createDispatcher().dispatch(interaction);

            expect(
                harness.localeService.getLanguageForInteraction,
            ).toHaveBeenCalledWith(interaction);
            expect(harness.lookup.resolve).toHaveBeenCalledWith(interaction);
            expect(debugGate.execute).toHaveBeenCalledTimes(1);

            const [context] = vi.mocked(debugGate.execute).mock.calls[0];

            expect(context.interaction).toBe(interaction);
            expect(context.kind).toBe(InteractionKind.ChatInput);
            expect(context.target).toBe(target);
            expect(context.language).toBe("kr");
            expect(context.isOwner).toBe(true);
            expect(context.translate("commandNotFound")).toBe(
                new I18nService().translate(
                    "kr",
                    "interactionPipeline:commandNotFound",
                ),
            );
        });

        it("marks a user who is not a bot owner as not an owner", async () => {
            await using harness = await createHarness();
            const debugGate = findStep(harness.steps, DebugGateStep);

            spyOnSteps(harness.steps);

            await harness
                .createDispatcher()
                .dispatch(createFakeChatInput({ commandName: "ping" }));

            expect(vi.mocked(debugGate.execute).mock.calls[0][0].isOwner).toBe(
                false,
            );
        });

        it("keeps the kind and an undefined target when no handler is registered", async () => {
            await using harness = await createHarness();
            const debugGate = findStep(harness.steps, DebugGateStep);

            spyOnSteps(harness.steps);

            await harness
                .createDispatcher()
                .dispatch(createFakeButton({ customId: "vote#1" }));

            const [context] = vi.mocked(debugGate.execute).mock.calls[0];

            expect(context.kind).toBe(InteractionKind.Button);
            expect(context.target).toBeUndefined();
        });

        it.each([
            [
                "a chat input command",
                () => createFakeChatInput({ commandName: "ping" }),
                InteractionKind.ChatInput,
            ],
            [
                "a user context menu command",
                () =>
                    createFakeUserContextMenu({
                        commandName: "Report",
                        targetUser: createFakeUser({ id: "target" }),
                    }),
                InteractionKind.UserContextMenu,
            ],
            [
                "a message context menu command",
                () =>
                    createFakeMessageContextMenu({
                        commandName: "Report",
                        targetMessage: createFakeMessage(),
                    }),
                InteractionKind.MessageContextMenu,
            ],
            [
                "a button",
                () => createFakeButton({ customId: "vote#1" }),
                InteractionKind.Button,
            ],
            [
                "a modal submission",
                () => createFakeModal({ customId: "form#1", fields: {} }),
                InteractionKind.ModalSubmit,
            ],
        ])("gives %s its kind", async (_, create, kind) => {
            await using harness = await createHarness();
            const debugGate = findStep(harness.steps, DebugGateStep);

            spyOnSteps(harness.steps);

            await harness.createDispatcher().dispatch(create());

            expect(vi.mocked(debugGate.execute).mock.calls[0][0].kind).toBe(
                kind,
            );
        });
    });

    describe("interactions it ignores", () => {
        it("does nothing for a select menu", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);
            const interaction = createFakeStringSelectMenu({
                customId: "pick#1",
            });

            await harness.createDispatcher().dispatch(interaction);

            expect(ran).toEqual([]);
            expect(harness.lookup.resolve).not.toHaveBeenCalled();
            expect(
                harness.localeService.getLanguageForInteraction,
            ).not.toHaveBeenCalled();
            expect(interaction.reply).not.toHaveBeenCalled();
            expect(harness.gateway.reportError).not.toHaveBeenCalled();
        });

        it("does nothing for a button whose route is exempt", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);
            const interaction = createFakeButton({ customId: "confirm#123#1" });

            CacheManager.exemptedButtonCustomIds.add("confirm");

            await harness.createDispatcher().dispatch(interaction);

            expect(ran).toEqual([]);
            expect(harness.lookup.resolve).not.toHaveBeenCalled();
            expect(
                harness.localeService.getLanguageForInteraction,
            ).not.toHaveBeenCalled();
            expect(interaction.reply).not.toHaveBeenCalled();
            expect(harness.gateway.reportError).not.toHaveBeenCalled();
        });

        it("handles a button whose route is not exempt", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);

            CacheManager.exemptedButtonCustomIds.add("confirm");

            await harness
                .createDispatcher()
                .dispatch(createFakeButton({ customId: "vote#confirm" }));

            expect(ran).toContain(DebugGateStep);
        });

        it("does not exempt other kinds of interaction by their name", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);

            CacheManager.exemptedButtonCustomIds.add("confirm");

            await harness
                .createDispatcher()
                .dispatch(createFakeChatInput({ commandName: "confirm" }));

            expect(ran).toContain(DebugGateStep);
        });
    });

    describe("autocomplete", () => {
        it("responds with no choices when there is no handler", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);
            const interaction = createFakeAutocomplete({
                commandName: "ping",
                focused: { name: "query", value: "a" },
            });

            await harness.createDispatcher().dispatch(interaction);

            expect(harness.lookup.resolveAutocomplete).toHaveBeenCalledWith(
                interaction,
            );
            expect(interaction.respond).toHaveBeenCalledTimes(1);
            expect(interaction.respond).toHaveBeenCalledWith([]);
            expect(
                harness.localeService.getLanguageForInteraction,
            ).not.toHaveBeenCalled();
            expect(ran).toEqual([]);
        });

        it("runs the handler with the interaction and the computed language, outside the pipeline", async () => {
            await using harness = await createHarness();
            const ran = spyOnSteps(harness.steps);
            const handler = vi.fn(async () => undefined);
            const interaction = createFakeAutocomplete({
                commandName: "ping",
                focused: { name: "query", value: "a" },
            });

            harness.lookup.resolveAutocomplete.mockReturnValue(handler);
            harness.localeService.getLanguageForInteraction.mockReturnValue(
                "kr",
            );

            await harness.createDispatcher().dispatch(interaction);

            expect(handler).toHaveBeenCalledExactlyOnceWith({
                interaction,
                language: "kr",
            });
            expect(
                harness.localeService.getLanguageForInteraction,
            ).toHaveBeenCalledExactlyOnceWith(interaction);
            expect(interaction.respond).not.toHaveBeenCalled();
            expect(ran).toEqual([]);
        });

        it("reports a handler error, and does not reject", async () => {
            await using harness = await createHarness();
            const error = new Error("autocomplete failed");

            harness.lookup.resolveAutocomplete.mockReturnValue(async () => {
                throw error;
            });

            await expect(
                harness.createDispatcher().dispatch(
                    createFakeAutocomplete({
                        commandName: "ping",
                        focused: { name: "query", value: "a" },
                    }),
                ),
            ).resolves.toBeUndefined();

            expect(harness.gateway.reportError).toHaveBeenCalledTimes(1);
            expect(harness.gateway.reportError).toHaveBeenCalledWith(error);
        });

        it("reports a failed response when there is no handler, and does not reject", async () => {
            await using harness = await createHarness();
            const error = Object.assign(new Error("Unknown interaction"), {
                code: 10062,
            });
            const interaction = createFakeAutocomplete({
                commandName: "ping",
                focused: { name: "query", value: "a" },
            });

            vi.mocked(interaction.respond).mockRejectedValueOnce(error);

            await expect(
                harness.createDispatcher().dispatch(interaction),
            ).resolves.toBeUndefined();

            expect(harness.gateway.reportError).toHaveBeenCalledWith(error);
        });

        it("does not reject when reporting the error throws as well", async () => {
            await using harness = await createHarness();
            harness.lookup.resolveAutocomplete.mockReturnValue(async () => {
                throw new Error("handler failed");
            });
            harness.gateway.reportError.mockImplementation(() => {
                throw new Error("report failed");
            });

            await expect(
                harness.createDispatcher().dispatch(
                    createFakeAutocomplete({
                        commandName: "ping",
                        focused: { name: "query", value: "a" },
                    }),
                ),
            ).resolves.toBeUndefined();

            expect(harness.gateway.reportError).toHaveBeenCalledTimes(1);
        });
    });

    describe("errors", () => {
        it("reports, and does not reject, when a gate reply throws Unknown interaction", async () => {
            await using harness = await createHarness();
            const error = Object.assign(new Error("Unknown interaction"), {
                code: 10062,
            });
            const interaction = createFakeChatInput({ commandName: "ping" });

            vi.mocked(interaction.reply).mockRejectedValueOnce(error);

            await expect(
                harness.createDispatcher().dispatch(interaction),
            ).resolves.toBeUndefined();

            expect(interaction.reply).toHaveBeenCalledTimes(1);
            expect(harness.gateway.reportError).toHaveBeenCalledTimes(1);
            expect(harness.gateway.reportError).toHaveBeenCalledWith(error);
        });

        it("reports, and does not reject, when a step throws", async () => {
            await using harness = await createHarness();
            const error = new Error("step bug");

            spyOnSteps(harness.steps);
            vi.mocked(
                findStep(harness.steps, NotFoundStep).execute,
            ).mockRejectedValue(error);

            await expect(
                harness
                    .createDispatcher()
                    .dispatch(createFakeChatInput({ commandName: "ping" })),
            ).resolves.toBeUndefined();

            expect(harness.gateway.reportError).toHaveBeenCalledWith(error);
        });

        it("reports, and does not reject, when the language cannot be found", async () => {
            await using harness = await createHarness();
            const error = new Error("preferences are unavailable");

            harness.localeService.getLanguageForInteraction.mockImplementation(
                () => {
                    throw error;
                },
            );

            await expect(
                harness
                    .createDispatcher()
                    .dispatch(createFakeChatInput({ commandName: "ping" })),
            ).resolves.toBeUndefined();

            expect(harness.gateway.reportError).toHaveBeenCalledWith(error);
        });
    });
});

describe("InteractionDispatcher with the registered pipeline", () => {
    async function createRegisteredHarness({ isDebug = false } = {}) {
        const config = buildTestConfig(isDebug);
        const gateway = createFakeDiscordGateway();
        const responder = createFakeResponder();
        const interactions = createEmptyBotInteractions();
        const bot = createFakeBot(interactions);

        const testContainer = await createTestContainer({
            instances: { config, discordClient: bot },
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.discordGateway,
                    gateway,
                );
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
            },
        });

        useContainer(testContainer);

        const registry: IInteractionRegistry = testContainer.resolve(
            dependencyTokens.interactionRegistry,
        );

        return {
            bot,
            gateway,
            registry,
            container: testContainer,
            dispatcher: testContainer.resolve(
                dependencyTokens.interactionDispatcher,
            ),
            [Symbol.asyncDispose]: async () => {
                useContainer(container);
                await testContainer[Symbol.asyncDispose]();
            },
        };
    }

    it("runs a legacy chat input command through the nine steps", async () => {
        await using harness = await createRegisteredHarness();
        const command = createLegacyCommand("ping");
        const interaction = createFakeChatInput({
            commandName: "ping",
            channel: createFakeChannel({ name: "general" }),
        });

        harness.registry.addLegacy({
            kind: InteractionKind.ChatInput,
            name: "ping",
            module: command,
        });

        await harness.dispatcher.dispatch(interaction);

        expect(command.run).toHaveBeenCalledTimes(1);
        expect(command.run).toHaveBeenCalledWith(harness.bot, interaction);
        expect(interaction.reply).not.toHaveBeenCalled();
        expect(harness.gateway.reportError).not.toHaveBeenCalled();
    });

    it("runs a legacy button through the nine steps", async () => {
        await using harness = await createRegisteredHarness();
        const button = createLegacyButton();
        const interaction = createFakeButton({
            customId: "vote#1",
            channel: createFakeChannel({ name: "general" }),
        });

        harness.registry.addLegacy({
            kind: InteractionKind.Button,
            name: "vote",
            module: button,
        });

        await harness.dispatcher.dispatch(interaction);

        expect(button.run).toHaveBeenCalledWith(harness.bot, interaction);
        expect(harness.gateway.reportError).not.toHaveBeenCalled();
    });

    it("tells the user when no handler is registered", async () => {
        await using harness = await createRegisteredHarness();
        const interaction = createFakeChatInput({ commandName: "missing" });

        await harness.dispatcher.dispatch(interaction);

        expect(interaction.reply).toHaveBeenCalledTimes(1);
        expect(interaction.reply).toHaveBeenCalledWith({
            content: MessageCreator.createReject(
                new I18nService().translate(
                    "en",
                    "interactionPipeline:commandNotFound",
                ),
            ),
            flags: MessageFlags.Ephemeral,
        });
    });

    it("is registered as a singleton", async () => {
        await using harness = await createRegisteredHarness();

        expect(
            harness.container.resolve(dependencyTokens.interactionDispatcher),
        ).toBe(harness.dispatcher);
    });
});
