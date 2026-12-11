import { pipelineStepOrder } from "@core/interactions/pipeline/pipelineStepOrder";
import { CooldownStep } from "@core/interactions/pipeline/steps/CooldownStep";
import { DebugGateStep } from "@core/interactions/pipeline/steps/DebugGateStep";
import { EphemeralStep } from "@core/interactions/pipeline/steps/EphemeralStep";
import { InstantDeferStep } from "@core/interactions/pipeline/steps/InstantDeferStep";
import { MaintenanceStep } from "@core/interactions/pipeline/steps/MaintenanceStep";
import { NotFoundStep } from "@core/interactions/pipeline/steps/NotFoundStep";
import { PermissionStep } from "@core/interactions/pipeline/steps/PermissionStep";
import { RunStep } from "@core/interactions/pipeline/steps/RunStep";
import { UsageLogStep } from "@core/interactions/pipeline/steps/UsageLogStep";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeBot } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("pipelineStepOrder", () => {
    it("lists the steps in the order that the legacy dispatchers ran them", () => {
        expect(pipelineStepOrder).toEqual([
            DebugGateStep,
            NotFoundStep,
            MaintenanceStep,
            PermissionStep,
            CooldownStep,
            UsageLogStep,
            EphemeralStep,
            InstantDeferStep,
            RunStep,
        ]);
    });

    it("contains each step exactly once", () => {
        expect(new Set(pipelineStepOrder).size).toBe(pipelineStepOrder.length);
        expect(pipelineStepOrder).toHaveLength(9);
    });
});

describe("pipeline step registration", () => {
    it("resolves every step under the one multi-token", async () => {
        await using container = await createTestContainer({
            instances: { discordClient: createFakeBot() },
        });

        const steps = container.resolveAll(
            dependencyTokens.interactionPipelineStep,
        );

        expect(steps).toHaveLength(9);
        expect(steps.map((step) => step.constructor)).toEqual(
            expect.arrayContaining([...pipelineStepOrder]),
        );
    });

    it("resolves each step as a singleton", async () => {
        await using container = await createTestContainer({
            instances: { discordClient: createFakeBot() },
        });

        const first = container.resolveAll(
            dependencyTokens.interactionPipelineStep,
        );
        const second = container.resolveAll(
            dependencyTokens.interactionPipelineStep,
        );

        expect(second).toHaveLength(9);

        for (const step of first) {
            expect(second).toContain(step);
        }
    });

    it("lets every resolved step be placed by pipelineStepOrder", async () => {
        await using container = await createTestContainer({
            instances: { discordClient: createFakeBot() },
        });

        const steps = container.resolveAll(
            dependencyTokens.interactionPipelineStep,
        );

        const ordered = [...steps].sort(
            (a, b) =>
                pipelineStepOrder.findIndex((cls) => a instanceof cls) -
                pipelineStepOrder.findIndex((cls) => b instanceof cls),
        );

        expect(ordered.map((step) => step.constructor)).toEqual(
            pipelineStepOrder,
        );
    });
});
