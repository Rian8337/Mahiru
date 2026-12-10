import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { RunStep } from "@core/interactions/pipeline/steps/RunStep";
import { createFakeDiscordGateway, createFakeResponder } from "@test/fakes";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { buildTestConfig } from "@test/setup/testConfig";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { describe, expect, it } from "vitest";
import {
    createFakeTarget,
    createInteractionPipelineContext,
    pipelineInteractionFactories,
} from "../createInteractionPipelineContext";

const commandExecutionFailed =
    "I'm sorry, I encountered an error when processing the command.";

describe("RunStep", () => {
    function createStep() {
        const responder = createFakeResponder();
        const gateway = createFakeDiscordGateway();

        return { responder, gateway, step: new RunStep(responder, gateway) };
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
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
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
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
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
                content: MessageCreator.createReject(commandExecutionFailed),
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
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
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
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const { responder, step } = createStep();
        const interaction = pipelineInteractionFactories[0][1]();
        const target = createFakeTarget();
        target.run.mockRejectedValue(new Error("boom"));

        await step.execute(
            createInteractionPipelineContext({ interaction, target, language }),
        );

        expect(responder.reply).toHaveBeenCalledWith(interaction, {
            content: MessageCreator.createReject(text),
        });
    });

    describe("when the failure reply is slow or fails", () => {
        // Legacy started the reply without awaiting it, and emitted the error right
        // after, so the error is reported even while the reply is still pending, and
        // a rejected reply is not handled here.
        it("reports the error without waiting for the failure reply", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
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

        it("still reports the error when the failure reply rejects", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const { responder, gateway, step } = createStep();
            const target = createFakeTarget();
            const error = new Error("boom");
            target.run.mockRejectedValue(error);

            // The test handles this rejection itself, because the step leaves it unhandled, as before.
            const replyFailure = Promise.reject(
                new Error("unknown interaction"),
            );
            replyFailure.catch(() => undefined);
            responder.reply.mockReturnValue(replyFailure);

            await expect(
                step.execute(
                    createInteractionPipelineContext({
                        interaction: pipelineInteractionFactories[0][1](),
                        target,
                    }),
                ),
            ).resolves.toBe(PipelineStepResult.Stop);

            expect(gateway.reportError).toHaveBeenCalledWith(error);
        });
    });

    it("waits for the target to finish", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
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
