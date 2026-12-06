import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { UsageLogStep } from "@core/interactions/pipeline/steps/UsageLogStep";
import {
    createFakeButton,
    createFakeChannel,
    createFakeChatInput,
    createFakeLogger,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeModal,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import { ChannelType } from "discord.js";
import { describe, expect, it } from "vitest";
import {
    createFakeTarget,
    createPipelineContext,
} from "../createPipelineContext";

function createNamedChannel(name: string) {
    const channel = createFakeChannel();

    // The fake channel does not model a name, so it is added for the log line.
    Reflect.set(channel, "name", name);

    return channel;
}

function createDmChannel() {
    return createFakeChannel({ type: ChannelType.DM });
}

describe("UsageLogStep", () => {
    function createStep() {
        const logger = createFakeLogger();

        return { logger, step: new UsageLogStep(logger) };
    }

    it("runs for every kind the pipeline handles", () => {
        expect(createStep().step.kinds).toEqual(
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
        it("slash log line includes group, sub and options", async () => {
            const { logger, step } = createStep();

            const result = await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "pool",
                        group: "leaderboard",
                        subcommand: "view",
                        options: {
                            player: "Rian8337",
                            page: 3,
                            hidden: true,
                            target: createFakeUser({ username: "alice" }),
                        },
                        channel: createNamedChannel("general"),
                        user: createFakeUser({ username: "bob" }),
                    }),
                    target: createFakeTarget({ logName: "pool" }),
                }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(logger.info).toHaveBeenCalledTimes(1);
            expect(logger.info).toHaveBeenCalledWith(
                "Slash: bob (#general): pool leaderboard view player:Rian8337 page:3 hidden:true target:@alice",
            );
        });

        it("includes the subcommand without a group", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "pool",
                        subcommand: "view",
                        options: { player: "Rian8337" },
                        channel: createNamedChannel("general"),
                    }),
                    target: createFakeTarget({ logName: "pool" }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Slash: username (#general): pool view player:Rian8337",
            );
        });

        it("includes the options of a command without subcommands", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "ping",
                        options: { text: "hi" },
                        channel: createNamedChannel("general"),
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Slash: username (#general): ping text:hi",
            );
        });

        // The line is built as `${prefix} ${options}`, so without options it ends in a space.
        it("ends with a space when there are no options", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "ping",
                        channel: createNamedChannel("general"),
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Slash: username (#general): ping ",
            );
        });

        it("uses (DM) for a DM channel", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "ping",
                        guildId: null,
                        channel: createDmChannel(),
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Slash: username (DM): ping ",
            );
        });

        it("omits the channel when it is not cached", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "ping",
                        channel: null,
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith("Slash: username: ping ");
        });

        // `case !!v.value` skips values that are falsy, so they log as `name:`.
        it("logs an option with a falsy value as its name alone", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeChatInput({
                        commandName: "ping",
                        options: { count: 0, flag: false, text: "" },
                        channel: createNamedChannel("general"),
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Slash: username (#general): ping count: flag: text:",
            );
        });

        it("logs channel and role options by name", async () => {
            const { logger, step } = createStep();
            const interaction = createFakeChatInput({
                commandName: "ping",
                channel: createNamedChannel("general"),
            });

            // The fake cannot build channel and role options, so the data is replaced.
            Reflect.set(interaction.options, "data", [
                { name: "where", channel: { name: "lounge" }, value: "1" },
                { name: "who", user: { tag: "carol" }, value: "2" },
                { name: "rank", role: { name: "Admin" }, value: "3" },
            ]);

            await step.execute(createPipelineContext({ interaction }));

            expect(logger.info).toHaveBeenCalledWith(
                "Slash: username (#general): ping where:#lounge who:@carol rank:@Admin",
            );
        });
    });

    describe("for a button", () => {
        it("button log line uses (DM)", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeButton({
                        customId: "vote#1#2",
                        guildId: null,
                        channel: createDmChannel(),
                    }),
                    target: createFakeTarget({
                        kind: InteractionKind.Button,
                        logName: "vote",
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledTimes(1);
            expect(logger.info).toHaveBeenCalledWith(
                "Button: username (DM): vote",
            );
        });

        it("logs the route of the custom id in a guild channel", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeButton({
                        customId: "vote#1#2",
                        channel: createNamedChannel("general"),
                    }),
                    target: createFakeTarget({
                        kind: InteractionKind.Button,
                        logName: "vote",
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Button: username (#general): vote",
            );
        });
    });

    describe("for a context menu command", () => {
        it("logs a user context menu with the Context Menu prefix", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeUserContextMenu({
                        commandName: "Report",
                        targetUser: createFakeUser({ id: "target" }),
                        channel: createNamedChannel("general"),
                    }),
                    target: createFakeTarget({
                        kind: InteractionKind.UserContextMenu,
                        logName: "Report",
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Context Menu: username (#general): Report",
            );
        });

        it("logs a message context menu with the Context Menu prefix", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeMessageContextMenu({
                        commandName: "Report",
                        targetMessage: createFakeMessage(),
                        guildId: null,
                        channel: createDmChannel(),
                    }),
                    target: createFakeTarget({
                        kind: InteractionKind.MessageContextMenu,
                        logName: "Report",
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Context Menu: username (DM): Report",
            );
        });
    });

    describe("for a modal submission", () => {
        it("logs with the Modal prefix", async () => {
            const { logger, step } = createStep();

            await step.execute(
                createPipelineContext({
                    interaction: createFakeModal({
                        customId: "form#1",
                        fields: {},
                        channel: createNamedChannel("general"),
                    }),
                    target: createFakeTarget({
                        kind: InteractionKind.ModalSubmit,
                        logName: "form",
                    }),
                }),
            );

            expect(logger.info).toHaveBeenCalledWith(
                "Modal: username (#general): form",
            );
        });
    });
});
