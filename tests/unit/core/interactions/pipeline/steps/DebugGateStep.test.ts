import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { DebugGateStep } from "@core/interactions/pipeline/steps/DebugGateStep";
import { MessageFormatter } from "@discord/MessageFormatter";
import { buildTestConfig } from "@test/setup/testConfig";
import { MessageFlags } from "discord.js";
import { describe, expect, it } from "vitest";
import {
    createInteractionPipelineContext,
    expectGateRejection,
    pipelineInteractionFactories,
} from "../createInteractionPipelineContext";

const debugModeActive =
    "I'm sorry, I'm in debug mode now. I cannot accept commands from anyone beside bot owners!";

describe("DebugGateStep", () => {
    it("runs for every kind the pipeline handles", () => {
        expect(
            new DebugGateStep(
                buildTestConfig(),
                new MessageFormatter(buildTestConfig()),
            ).kinds,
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
        it("rejects non-owners in debug", async () => {
            const config = buildTestConfig(true);
            const interaction = create();

            const result = await new DebugGateStep(
                config,
                new MessageFormatter(config),
            ).execute(createInteractionPipelineContext({ interaction }));

            expect(result).toBe(PipelineStepResult.Stop);
            expectGateRejection(interaction, debugModeActive, true);
        });

        it("lets owners through in debug", async () => {
            const config = buildTestConfig(true);
            const interaction = create();

            const result = await new DebugGateStep(
                config,
                new MessageFormatter(config),
            ).execute(
                createInteractionPipelineContext({
                    interaction,
                    isOwner: true,
                }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.reply).not.toHaveBeenCalled();
        });

        it("passes everyone outside debug", async () => {
            const config = buildTestConfig(false);
            const interaction = create();

            const result = await new DebugGateStep(
                config,
                new MessageFormatter(config),
            ).execute(createInteractionPipelineContext({ interaction }));

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.reply).not.toHaveBeenCalled();
        });
    });

    it("replies with the debug reject emoji and an ephemeral flag", async () => {
        const config = buildTestConfig(true);
        const interaction = pipelineInteractionFactories[0][1]();

        await new DebugGateStep(config, new MessageFormatter(config)).execute(
            createInteractionPipelineContext({ interaction }),
        );

        expect(interaction.reply).toHaveBeenCalledWith({
            content: `<:emoji:1300058912279761011> **| ${debugModeActive}**`,
            flags: MessageFlags.Ephemeral,
        });
    });

    it.each([
        [
            "kr",
            "죄송해요, 전 지금 디버그 모드에요. 오직 봇 소유자들의 명령어만 받을 수 있어요!",
        ],
        [
            "es",
            "Lo siento, estoy en modo de pruebas ahora. No puedo aceptar comandos de nadie, excepto dueños del bot!",
        ],
        ["id", debugModeActive],
    ] as const)("rejects in %s", async (language, text) => {
        const config = buildTestConfig(true);
        const interaction = pipelineInteractionFactories[0][1]();

        await new DebugGateStep(config, new MessageFormatter(config)).execute(
            createInteractionPipelineContext({ interaction, language }),
        );

        expectGateRejection(interaction, text, true);
    });
});
