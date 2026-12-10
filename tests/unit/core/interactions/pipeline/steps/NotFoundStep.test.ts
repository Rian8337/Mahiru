import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { NotFoundStep } from "@core/interactions/pipeline/steps/NotFoundStep";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { buildTestConfig } from "@test/setup/testConfig";
import { describe, expect, it } from "vitest";
import {
    createInteractionPipelineContext,
    expectGateRejection,
    pipelineInteractionFactories,
} from "../createInteractionPipelineContext";

const commandNotFound = "I'm sorry, I cannot find the command with that name.";

describe("NotFoundStep", () => {
    it("runs for every kind the pipeline handles", () => {
        expect(new NotFoundStep().kinds).toEqual(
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
        it("rejects with commandNotFound when no target", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const interaction = create();

            const result = await new NotFoundStep().execute(
                createInteractionPipelineContext({ interaction, target: null }),
            );

            expect(result).toBe(PipelineStepResult.Stop);
            expectGateRejection(interaction, commandNotFound);
        });

        it("continues when there is a target", async () => {
            await using _scope = await createHandlerScope({
                instances: { config: buildTestConfig() },
            });
            const interaction = create();

            const result = await new NotFoundStep().execute(
                createInteractionPipelineContext({ interaction }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.reply).not.toHaveBeenCalled();
        });
    });

    it.each([
        ["kr", "죄송해요, 그런 이름의 명령어를 찾지 못했어요."],
        ["es", "Lo siento, no puedo encontrar el comando con ese nombre."],
        ["id", commandNotFound],
    ] as const)("rejects in %s", async (language, text) => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = pipelineInteractionFactories[0][1]();

        await new NotFoundStep().execute(
            createInteractionPipelineContext({
                interaction,
                target: null,
                language,
            }),
        );

        expectGateRejection(interaction, text);
    });
});
