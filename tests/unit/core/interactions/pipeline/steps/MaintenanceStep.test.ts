import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { MaintenanceStep } from "@core/interactions/pipeline/steps/MaintenanceStep";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { buildTestConfig } from "@test/setup/testConfig";
import { describe, expect, it } from "vitest";
import {
    createInteractionPipelineContext,
    expectGateRejection,
    pipelineInteractionFactories,
} from "../createInteractionPipelineContext";

describe("MaintenanceStep", () => {
    it("runs for every kind the pipeline handles", () => {
        expect(new MaintenanceStep(buildTestConfig()).kinds).toEqual(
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
        it("rejects non-owners with the reason", async () => {
            const config = buildTestConfig();
            config.maintenance = true;
            config.maintenanceReason = "a database migration";
            await using _scope = await createHandlerScope({
                instances: { config },
            });
            const interaction = create();

            const result = await new MaintenanceStep(config).execute(
                createInteractionPipelineContext({ interaction }),
            );

            expect(result).toBe(PipelineStepResult.Stop);
            expectGateRejection(
                interaction,
                "I'm sorry, I'm currently under maintenance due to `a database migration`. Please try again later!",
            );
        });

        it("lets owners through", async () => {
            const config = buildTestConfig();
            config.maintenance = true;
            await using _scope = await createHandlerScope({
                instances: { config },
            });
            const interaction = create();

            const result = await new MaintenanceStep(config).execute(
                createInteractionPipelineContext({
                    interaction,
                    isOwner: true,
                }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.reply).not.toHaveBeenCalled();
        });

        it("passes everyone outside maintenance", async () => {
            const config = buildTestConfig();
            await using _scope = await createHandlerScope({
                instances: { config },
            });
            const interaction = create();

            const result = await new MaintenanceStep(config).execute(
                createInteractionPipelineContext({ interaction }),
            );

            expect(result).toBe(PipelineStepResult.Continue);
            expect(interaction.reply).not.toHaveBeenCalled();
        });
    });

    it("rejects with the default reason when none was set", async () => {
        const config = buildTestConfig();
        config.maintenance = true;
        await using _scope = await createHandlerScope({
            instances: { config },
        });
        const interaction = pipelineInteractionFactories[0][1]();

        await new MaintenanceStep(config).execute(
            createInteractionPipelineContext({ interaction }),
        );

        expectGateRejection(
            interaction,
            "I'm sorry, I'm currently under maintenance due to `Unknown`. Please try again later!",
        );
    });

    it.each([
        [
            "kr",
            "죄송해요, 전 다음 이유로 점검중이에요: `scheduled work`. 나중에 다시 시도해 주세요!",
        ],
        [
            "es",
            "Lo siento, me encuentro en mantenimiento con motivo de `scheduled work`. Por favor, intenta de nuevo más tarde!",
        ],
        [
            "id",
            "I'm sorry, I'm currently under maintenance due to `scheduled work`. Please try again later!",
        ],
    ] as const)("rejects in %s", async (language, text) => {
        const config = buildTestConfig();
        config.maintenance = true;
        config.maintenanceReason = "scheduled work";
        await using _scope = await createHandlerScope({
            instances: { config },
        });
        const interaction = pipelineInteractionFactories[0][1]();

        await new MaintenanceStep(config).execute(
            createInteractionPipelineContext({ interaction, language }),
        );

        expectGateRejection(interaction, text);
    });

    // Legacy formatted the message with `%s` replacement and then ran it through
    // `createReject`, which formats again, so a reason that contains `%s` throws.
    it("throws for a reason that contains a format placeholder, as before", async () => {
        const config = buildTestConfig();
        config.maintenance = true;
        config.maintenanceReason = "100%s down";
        await using _scope = await createHandlerScope({
            instances: { config },
        });
        const interaction = pipelineInteractionFactories[0][1]();

        await expect(
            new MaintenanceStep(config).execute(
                createInteractionPipelineContext({ interaction }),
            ),
        ).rejects.toThrow("Amount of replacements");

        expect(interaction.reply).not.toHaveBeenCalled();
    });
});
