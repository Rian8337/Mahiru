import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { EphemeralStep } from "@core/interactions/pipeline/steps/EphemeralStep";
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
import { CommandUtilManager } from "@utils/managers/CommandUtilManager";
import { Collection } from "discord.js";
import { afterEach, describe, expect, it } from "vitest";
import {
    createFakeTarget,
    createInteractionPipelineContext,
} from "../createInteractionPipelineContext";

describe("EphemeralStep", () => {
    afterEach(() => {
        CommandUtilManager.globallyDisabledCommands.clear();
        CommandUtilManager.guildDisabledCommands.clear();
        CommandUtilManager.channelDisabledCommands.clear();
    });

    it("runs for every kind the pipeline handles", () => {
        expect(new EphemeralStep(buildTestConfig()).kinds).toEqual(
            new Set([
                InteractionKind.ChatInput,
                InteractionKind.UserContextMenu,
                InteractionKind.MessageContextMenu,
                InteractionKind.Button,
                InteractionKind.ModalSubmit,
            ]),
        );
    });

    describe("for a chat input command", () => {
        async function run(
            options: {
                inGuild?: boolean;
                replyEphemeral?: boolean;
                maintenance?: boolean;
            } = {},
        ) {
            const config = buildTestConfig();
            config.maintenance = options.maintenance ?? false;

            const interaction = createFakeChatInput({
                commandName: "ping",
                guildId: options.inGuild === false ? null : "guild",
            });

            const result = await new EphemeralStep(config).execute(
                createInteractionPipelineContext({
                    interaction,
                    target: createFakeTarget({
                        replyEphemeral: options.replyEphemeral ?? false,
                    }),
                }),
            );

            return { result, interaction };
        }

        it("is not ephemeral by default in guilds", async () => {
            const { result, interaction } = await run();

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.ephemeral).toBe(false);
        });

        it("is ephemeral in guilds when the handler asks for it", async () => {
            const { interaction } = await run({ replyEphemeral: true });

            expect(interaction.ephemeral).toBe(true);
        });

        it("never ephemeral in DMs for slash", async () => {
            const { interaction } = await run({
                inGuild: false,
                replyEphemeral: true,
                maintenance: true,
            });

            expect(interaction.ephemeral).toBe(false);
        });

        it("maintenance forces ephemeral", async () => {
            const { interaction } = await run({ maintenance: true });

            expect(interaction.ephemeral).toBe(true);
        });

        describe("disabled command forces ephemeral in guilds", () => {
            it("when it is disabled globally", async () => {
                CommandUtilManager.globallyDisabledCommands.set("ping", -1);

                const { interaction } = await run();

                expect(interaction.ephemeral).toBe(true);
            });

            it("when it is disabled in the guild", async () => {
                CommandUtilManager.guildDisabledCommands.set(
                    "guild",
                    new Collection([["ping", { name: "ping", cooldown: -1 }]]),
                );

                const { interaction } = await run();

                expect(interaction.ephemeral).toBe(true);
            });

            it("when it is disabled in the channel", async () => {
                CommandUtilManager.channelDisabledCommands.set(
                    "channel",
                    new Collection([["ping", { name: "ping", cooldown: -1 }]]),
                );

                const { interaction } = await run();

                expect(interaction.ephemeral).toBe(true);
            });

            it("but not when only a cooldown is set", async () => {
                CommandUtilManager.globallyDisabledCommands.set("ping", 30);
                CommandUtilManager.guildDisabledCommands.set(
                    "guild",
                    new Collection([["ping", { name: "ping", cooldown: 30 }]]),
                );

                const { interaction } = await run();

                expect(interaction.ephemeral).toBe(false);
            });

            it("but not in DMs", async () => {
                CommandUtilManager.globallyDisabledCommands.set("ping", -1);

                const { interaction } = await run({ inGuild: false });

                expect(interaction.ephemeral).toBe(false);
            });
        });
    });

    describe.each([
        [
            "user context menu",
            () =>
                createFakeUserContextMenu({
                    commandName: "ping",
                    targetUser: createFakeUser({ id: "target" }),
                    guildId: null,
                }),
        ],
        [
            "message context menu",
            () =>
                createFakeMessageContextMenu({
                    commandName: "ping",
                    targetMessage: createFakeMessage(),
                    guildId: null,
                }),
        ],
        ["button", () => createFakeButton({ customId: "ping", guildId: null })],
        [
            "modal submit",
            () =>
                createFakeModal({
                    customId: "ping",
                    fields: {},
                    guildId: null,
                }),
        ],
    ] as const)("for a %s", (_, create) => {
        async function run(replyEphemeral: boolean, maintenance: boolean) {
            const config = buildTestConfig();
            config.maintenance = maintenance;

            const interaction = create();

            await new EphemeralStep(config).execute(
                createInteractionPipelineContext({
                    interaction,
                    target: createFakeTarget({ replyEphemeral }),
                }),
            );

            return interaction;
        }

        it("is not ephemeral by default", async () => {
            expect((await run(false, false)).ephemeral).toBe(false);
        });

        it("is ephemeral when the handler asks for it, even in DMs", async () => {
            expect((await run(true, false)).ephemeral).toBe(true);
        });

        it("maintenance forces ephemeral, even in DMs", async () => {
            expect((await run(false, true)).ephemeral).toBe(true);
        });

        it("ignores disabled commands", async () => {
            CommandUtilManager.globallyDisabledCommands.set("ping", -1);

            expect((await run(false, false)).ephemeral).toBe(false);
        });
    });
});
