import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { RunStep } from "@core/interactions/pipeline/steps/RunStep";
import { MessageFormatter } from "@discord/MessageFormatter";
import { createFakeDiscordGateway, createFakeResponder } from "@test/fakes";
import { buildTestConfig } from "@test/setup/testConfig";
import { describe, expect, it, vi } from "vitest";
import {
    createFakeTarget,
    createInteractionPipelineContext,
    pipelineInteractionFactories,
} from "../createInteractionPipelineContext";

const commandExecutionFailed =
    "I'm sorry, I encountered an error when processing the command.";

describe("RunStep", () => {
    const formatter = new MessageFormatter(buildTestConfig());

    function createStep() {
        const responder = createFakeResponder();
        const gateway = createFakeDiscordGateway();

        return {
            responder,
            gateway,
            step: new RunStep(responder, gateway, formatter),
        };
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

    describe.each(pipelineInteractionFactories)("for a %s", (_, create) => {
        it("runs the target with the interaction", async () => {
            const { responder, gateway, step } = createStep();
            const interaction = create();
            const target = createFakeTarget();

            const result = await step.execute(
                createInteractionPipelineContext({
                    interaction,
                    target,
                    language: "id",
                }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(target.run).toHaveBeenCalledExactlyOnceWith({
                interaction,
                language: "id",
            });
            expect(responder.reply).not.toHaveBeenCalled();
            expect(gateway.reportError).not.toHaveBeenCalled();
        });

        it("on throw replies commandExecutionFailed and reports the error", async () => {
            const { responder, gateway, step } = createStep();
            const interaction = create();
            const target = createFakeTarget();
            const error = new Error("boom");
            target.run.mockRejectedValue(error);

            const result = await step.execute(
                createInteractionPipelineContext({ interaction, target }),
            );

            expect(result).toBe(PipelineStepResult.Stop);
            expect(responder.reply).toHaveBeenCalledTimes(1);
            expect(responder.reply).toHaveBeenCalledWith(interaction, {
                content: formatter.formatReject(commandExecutionFailed),
            });
            expect(gateway.reportError).toHaveBeenCalledTimes(1);
            expect(gateway.reportError).toHaveBeenCalledWith(error);

            // The reply is started before the error is reported.
            expect(responder.reply.mock.invocationCallOrder[0]).toBeLessThan(
                gateway.reportError.mock.invocationCallOrder[0],
            );

            // The failure reply goes through the responder, so the gate's direct reply is not used.
            expect(interaction.reply).not.toHaveBeenCalled();
        });
    });

    it("reports the error as thrown, whatever it is", async () => {
        const { gateway, step } = createStep();
        const target = createFakeTarget();
        target.run.mockRejectedValue("not an error");

        await step.execute(
            createInteractionPipelineContext({
                interaction: pipelineInteractionFactories[0][1](),
                target,
            }),
        );

        expect(gateway.reportError).toHaveBeenCalledWith("not an error");
    });

    it.each([
        ["kr", "죄송합니다, 명령을 처리하는 중에 오류가 발생했습니다."],
        ["es", "Lo siento, encontré un error al procesar el comando."],
        ["id", commandExecutionFailed],
    ] as const)("replies in %s", async (language, text) => {
        const { responder, step } = createStep();
        const interaction = pipelineInteractionFactories[0][1]();
        const target = createFakeTarget();
        target.run.mockRejectedValue(new Error("boom"));

        await step.execute(
            createInteractionPipelineContext({ interaction, target, language }),
        );

        expect(responder.reply).toHaveBeenCalledWith(interaction, {
            content: formatter.formatReject(text),
        });
    });

    describe("when the failure reply is slow or fails", () => {
        // Legacy started the reply without awaiting it, and emitted the error right
        // after, so the error is reported even while the reply is still pending, and
        // a rejected reply is reported on its own.
        it("reports the error without waiting for the failure reply", async () => {
            const { responder, gateway, step } = createStep();
            const target = createFakeTarget();
            target.run.mockRejectedValue(new Error("boom"));
            responder.reply.mockReturnValue(new Promise(() => undefined));

            const result = await step.execute(
                createInteractionPipelineContext({
                    interaction: pipelineInteractionFactories[0][1](),
                    target,
                }),
            );

            expect(result).toBe(PipelineStepResult.Stop);
            expect(gateway.reportError).toHaveBeenCalledTimes(1);
        });

        it("reports both errors when the failure reply rejects", async () => {
            const { responder, gateway, step } = createStep();
            const target = createFakeTarget();
            const error = new Error("boom");
            const replyError = new Error("unknown interaction");
            target.run.mockRejectedValue(error);
            responder.reply.mockRejectedValue(replyError);

            const unhandled: unknown[] = [];
            const onUnhandled = (reason: unknown) => unhandled.push(reason);
            process.on("unhandledRejection", onUnhandled);

            try {
                await expect(
                    step.execute(
                        createInteractionPipelineContext({
                            interaction: pipelineInteractionFactories[0][1](),
                            target,
                        }),
                    ),
                ).resolves.toBe(PipelineStepResult.Stop);

                await vi.waitFor(() =>
                    expect(gateway.reportError).toHaveBeenCalledTimes(2),
                );

                // Give Node the chance to flag a rejection nobody handled.
                await new Promise((resolve) => setImmediate(resolve));
            } finally {
                process.off("unhandledRejection", onUnhandled);
            }

            expect(gateway.reportError).toHaveBeenCalledWith(error);
            expect(gateway.reportError).toHaveBeenCalledWith(replyError);
            expect(unhandled).toEqual([]);
        });
    });

    it("waits for the target to finish", async () => {
        const { step } = createStep();
        const target = createFakeTarget();
        let finishRunning: () => void = () => undefined;

        target.run.mockReturnValue(
            new Promise((resolve) => {
                finishRunning = () => resolve(undefined);
            }),
        );

        const outcome = step.execute(
            createInteractionPipelineContext({
                interaction: pipelineInteractionFactories[0][1](),
                target,
            }),
        );

        let settled = false;
        void outcome.then(() => (settled = true));

        await Promise.resolve();
        expect(settled).toBe(false);

        finishRunning();

        await expect(outcome).resolves.toBe(PipelineStepResult.Continue);
    });
});
