import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { InstantDeferStep } from "@core/interactions/pipeline/steps/InstantDeferStep";
import { createFakeResponder } from "@test/fakes";
import { buildTestConfig } from "@test/setup/testConfig";
import { describe, expect, it } from "vitest";
import {
    createFakeTarget,
    createInteractionPipelineContext,
    pipelineInteractionFactories,
} from "../createInteractionPipelineContext";

describe("InstantDeferStep", () => {
    it("runs for every kind the pipeline handles", () => {
        expect(
            new InstantDeferStep(buildTestConfig(), createFakeResponder())
                .kinds,
        ).toEqual(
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
        it("defers in debug unless any meta opts out", async () => {
            const responder = createFakeResponder();
            const step = new InstantDeferStep(buildTestConfig(true), responder);

            const deferring = create();

            await expect(
                step.execute(
                    createInteractionPipelineContext({
                        interaction: deferring,
                        target: createFakeTarget({ instantDeferInDebug: true }),
                    }),
                ),
            ).resolves.toBe(PipelineStepResult.Continue);

            expect(responder.deferReply).toHaveBeenCalledTimes(1);
            expect(responder.deferReply).toHaveBeenCalledWith(deferring);

            responder.deferReply.mockClear();

            await expect(
                step.execute(
                    createInteractionPipelineContext({
                        interaction: create(),
                        target: createFakeTarget({
                            instantDeferInDebug: false,
                        }),
                    }),
                ),
            ).resolves.toBe(PipelineStepResult.Continue);

            expect(responder.deferReply).not.toHaveBeenCalled();
        });

        it("never defers outside debug", async () => {
            const responder = createFakeResponder();

            await new InstantDeferStep(
                buildTestConfig(false),
                responder,
            ).execute(
                createInteractionPipelineContext({
                    interaction: create(),
                    target: createFakeTarget({ instantDeferInDebug: true }),
                }),
            );

            expect(responder.deferReply).not.toHaveBeenCalled();
        });
    });

    it("waits for the deferral before continuing", async () => {
        const responder = createFakeResponder();
        let finishDeferring: () => void = () => undefined;

        responder.deferReply.mockReturnValue(
            new Promise((resolve) => {
                finishDeferring = () => resolve(undefined);
            }),
        );

        const outcome = new InstantDeferStep(
            buildTestConfig(true),
            responder,
        ).execute(
            createInteractionPipelineContext({
                interaction: pipelineInteractionFactories[0][1](),
            }),
        );

        let settled = false;
        void outcome.then(() => (settled = true));

        await Promise.resolve();
        expect(settled).toBe(false);

        finishDeferring();

        await expect(outcome).resolves.toBe(PipelineStepResult.Continue);
    });
});
