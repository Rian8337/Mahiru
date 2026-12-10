import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { CooldownStep } from "@core/interactions/pipeline/steps/CooldownStep";
import { CooldownStore } from "@services/cooldowns/CooldownStore";
import { Scheduler } from "@services/scheduling/Scheduler";
import {
    createFakeButton,
    createFakeChatInput,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeModal,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { buildTestConfig } from "@test/setup/testConfig";
import { CommandUtilManager } from "@utils/managers/CommandUtilManager";
import { Collection } from "discord.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    createFakeTarget,
    createInteractionPipelineContext,
    expectGateRejection,
} from "../createInteractionPipelineContext";

const commandInCooldown =
    "Hey, calm down with the command! I need to rest too, you know.";

// The ids of the fake user and channel, and the name of the fake command.
const channelKey = "user:channel:ping";
const globalKey = "user:ping";

describe("CooldownStep", () => {
    let scheduler: Scheduler;
    let store: CooldownStore;
    let step: CooldownStep;

    beforeEach(() => {
        vi.useFakeTimers();

        scheduler = new Scheduler();
        store = new CooldownStore(scheduler);
        step = new CooldownStep(store);
    });

    afterEach(() => {
        scheduler[Symbol.dispose]();
        vi.useRealTimers();

        CommandUtilManager.globalCommandCooldown = 0;
        CommandUtilManager.globallyDisabledCommands.clear();
        CommandUtilManager.guildDisabledCommands.clear();
        CommandUtilManager.channelDisabledCommands.clear();
    });

    function disableInGuild(cooldown: number) {
        CommandUtilManager.guildDisabledCommands.set(
            "guild",
            new Collection([["ping", { name: "ping", cooldown }]]),
        );
    }

    function disableInChannel(cooldown: number) {
        CommandUtilManager.channelDisabledCommands.set(
            "channel",
            new Collection([["ping", { name: "ping", cooldown }]]),
        );
    }

    async function runChatInput(
        cooldownSeconds: number,
        isOwner = false,
    ): Promise<PipelineStepResult> {
        return step.execute(
            createInteractionPipelineContext({
                interaction: createFakeChatInput({ commandName: "ping" }),
                isOwner,
                target: createFakeTarget({ cooldownSeconds }),
            }),
        );
    }

    // Advances time to just before a key expires, and then to its expiry.
    function expectKeyToLastExactly(
        key: Parameters<CooldownStore["isActive"]>[0],
        seconds: number,
    ) {
        vi.advanceTimersByTime(seconds * 1000 - 1);
        expect(store.isActive(key)).toBe(true);

        vi.advanceTimersByTime(1);
        expect(store.isActive(key)).toBe(false);
    }

    it("runs for chat input commands, context menus and buttons, but not modals", () => {
        expect(step.kinds).toEqual(
            new Set([
                InteractionKind.ChatInput,
                InteractionKind.UserContextMenu,
                InteractionKind.MessageContextMenu,
                InteractionKind.Button,
            ]),
        );

        // Modal submissions never had a cooldown, so they are not in the set.
        expect(step.kinds.has(InteractionKind.ModalSubmit)).toBe(false);
    });

    describe("for a chat input command", () => {
        it("rejects while the global key is active", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const interaction = createFakeChatInput({ commandName: "ping" });
            store.activate(globalKey, 10);

            const result = await step.execute(
                createInteractionPipelineContext({ interaction }),
            );

            expect(result).toBe(PipelineStepResult.Stop);
            expectGateRejection(interaction, commandInCooldown);
        });

        it("rejects while the channel key is active", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const interaction = createFakeChatInput({ commandName: "ping" });
            store.activate(channelKey, 10);

            const result = await step.execute(
                createInteractionPipelineContext({ interaction }),
            );

            expect(result).toBe(PipelineStepResult.Stop);
            expectGateRejection(interaction, commandInCooldown);
        });

        it("does not touch the keys of another user, channel or command", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            store.activate("other:channel:ping", 10);
            store.activate("user:other-channel:ping", 10);
            store.activate("user:pong", 10);
            store.activate("user:channel:pong", 10);

            await expect(runChatInput(5)).resolves.toBe(
                PipelineStepResult.Continue,
            );
        });

        it("sets the channel key when the channel cooldown is larger", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globalCommandCooldown = 5;

            await expect(runChatInput(30)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(globalKey)).toBe(false);
            expectKeyToLastExactly(channelKey, 30);
        });

        it("sets the global key when global is larger than channel", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globalCommandCooldown = 60;

            await expect(runChatInput(30)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expectKeyToLastExactly(globalKey, 60);
        });

        it("sets the global key when global equals channel and a global cooldown exists", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globalCommandCooldown = 30;

            await expect(runChatInput(30)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expectKeyToLastExactly(globalKey, 30);
        });

        it("sets the global key when global equals channel and the command is globally limited", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globallyDisabledCommands.set("ping", 30);

            await expect(runChatInput(30)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expectKeyToLastExactly(globalKey, 30);
        });

        it("uses the command's global cooldown when it exceeds the global cooldown", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globalCommandCooldown = 10;
            CommandUtilManager.globallyDisabledCommands.set("ping", 90);

            await expect(runChatInput(0)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expectKeyToLastExactly(globalKey, 90);
        });

        it("uses the guild cooldown as a channel cooldown", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            disableInGuild(45);

            await expect(runChatInput(10)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(globalKey)).toBe(false);
            expectKeyToLastExactly(channelKey, 45);
        });

        it("uses the channel cooldown when it is the largest", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            disableInGuild(45);
            disableInChannel(120);

            await expect(runChatInput(10)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(globalKey)).toBe(false);
            expectKeyToLastExactly(channelKey, 120);
        });

        it("sets nothing when every cooldown is zero", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });

            await expect(runChatInput(0)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expect(store.isActive(globalKey)).toBe(false);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("a disabled command (-1) adds no cooldown", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            disableInGuild(-1);
            disableInChannel(-1);
            CommandUtilManager.globallyDisabledCommands.set("ping", -1);

            await expect(runChatInput(0)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expect(store.isActive(globalKey)).toBe(false);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("a disabled command (-1) does not shorten the handler's own cooldown", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            disableInGuild(-1);

            await expect(runChatInput(20)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expectKeyToLastExactly(channelKey, 20);
        });

        it("sets no guild cooldown for an interaction outside a guild", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            disableInGuild(99);
            const interaction = createFakeChatInput({
                commandName: "ping",
                guildId: null,
            });

            await step.execute(
                createInteractionPipelineContext({
                    interaction,
                    target: createFakeTarget({ cooldownSeconds: 8 }),
                }),
            );

            expectKeyToLastExactly(channelKey, 8);
        });

        it("owner bypasses", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const interaction = createFakeChatInput({ commandName: "ping" });
            store.activate(globalKey, 10);
            store.activate(channelKey, 10);
            CommandUtilManager.globalCommandCooldown = 60;

            const result = await step.execute(
                createInteractionPipelineContext({
                    interaction,
                    isOwner: true,
                    target: createFakeTarget({ cooldownSeconds: 30 }),
                }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.reply).not.toHaveBeenCalled();

            // The owner's run did not extend the keys that were already active.
            vi.advanceTimersByTime(10_000);
            expect(store.isActive(globalKey)).toBe(false);
            expect(store.isActive(channelKey)).toBe(false);
        });

        it("owner does not set a cooldown", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });

            await expect(runChatInput(30, true)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive(channelKey)).toBe(false);
            expect(store.isActive(globalKey)).toBe(false);
        });

        it.each([
            [
                "kr",
                "저기, 명령어를 천천히 사용해 주세요! 아시다시피, 저도 좀 쉬어야죠.",
            ],
            ["es", "Hey, tranquilo con los comandos! Necesito descansar no?"],
            ["id", commandInCooldown],
        ] as const)("rejects in %s", async (language, text) => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const interaction = createFakeChatInput({ commandName: "ping" });
            store.activate(globalKey, 10);

            await step.execute(
                createInteractionPipelineContext({ interaction, language }),
            );

            expectGateRejection(interaction, text);
        });
    });

    describe("for a button", () => {
        function createButtonContext(cooldownSeconds: number, isOwner = false) {
            return createInteractionPipelineContext({
                interaction: createFakeButton({ customId: "vote#1" }),
                isOwner,
                target: createFakeTarget({
                    kind: InteractionKind.Button,
                    logName: "vote",
                    cooldownSeconds,
                }),
            });
        }

        it("rejects while the key of the route is active", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const context = createButtonContext(0);
            store.activate("user:vote", 10);

            await expect(step.execute(context)).resolves.toBe(
                PipelineStepResult.Stop,
            );

            expectGateRejection(context.interaction, commandInCooldown);
        });

        it("ignores a channel key, which only chat input commands check", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            store.activate("user:channel:vote", 10);

            await expect(step.execute(createButtonContext(0))).resolves.toBe(
                PipelineStepResult.Continue,
            );
        });

        it("sets the route key for the handler's cooldown", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });

            await expect(step.execute(createButtonContext(15))).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expectKeyToLastExactly("user:vote", 15);
        });

        it("sets the route key for the global cooldown when it is larger", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globalCommandCooldown = 40;

            await step.execute(createButtonContext(15));

            expectKeyToLastExactly("user:vote", 40);
        });

        it("does not read the per-command global cooldown or the guild and channel cooldowns", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globallyDisabledCommands.set("vote", 500);
            CommandUtilManager.guildDisabledCommands.set(
                "guild",
                new Collection([["vote", { name: "vote", cooldown: 500 }]]),
            );

            await step.execute(createButtonContext(15));

            expectKeyToLastExactly("user:vote", 15);
        });

        it("owner bypasses", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const context = createButtonContext(15, true);
            store.activate("user:vote", 10);

            await expect(step.execute(context)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(context.interaction.reply).not.toHaveBeenCalled();
        });
    });

    describe.each([
        [
            "user context menu",
            InteractionKind.UserContextMenu,
            () =>
                createFakeUserContextMenu({
                    commandName: "Report",
                    targetUser: createFakeUser({ id: "target" }),
                }),
        ],
        [
            "message context menu",
            InteractionKind.MessageContextMenu,
            () =>
                createFakeMessageContextMenu({
                    commandName: "Report",
                    targetMessage: createFakeMessage(),
                }),
        ],
    ] as const)("for a %s", (_, kind, create) => {
        function createMenuContext(cooldownSeconds: number, isOwner = false) {
            return createInteractionPipelineContext({
                interaction: create(),
                isOwner,
                target: createFakeTarget({
                    kind,
                    logName: "Report",
                    cooldownSeconds,
                }),
            });
        }

        it("rejects while the key of the command is active", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const context = createMenuContext(0);
            store.activate("user:Report", 10);

            await expect(step.execute(context)).resolves.toBe(
                PipelineStepResult.Stop,
            );

            expectGateRejection(context.interaction, commandInCooldown);
        });

        it("sets the command key for the larger of the handler and global cooldowns", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            CommandUtilManager.globalCommandCooldown = 12;

            await step.execute(createMenuContext(20));
            expectKeyToLastExactly("user:Report", 20);

            await step.execute(createMenuContext(3));
            expectKeyToLastExactly("user:Report", 12);
        });

        it("owner bypasses", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const context = createMenuContext(20, true);

            await expect(step.execute(context)).resolves.toBe(
                PipelineStepResult.Continue,
            );

            expect(store.isActive("user:Report")).toBe(false);
        });
    });

    describe("for a modal submission", () => {
        // The step is never given a modal by the dispatcher, because `kinds` omits
        // it. This pins that running it anyway would not be a cooldown check.
        it("modal has no cooldown", () => {
            const interaction = createFakeModal({
                customId: "form#1",
                fields: {},
            });

            expect(
                step.kinds.has(
                    createInteractionPipelineContext({ interaction }).kind,
                ),
            ).toBe(false);
        });
    });
});
