import type { IPipelineStep } from "./IPipelineStep";
import { CooldownStep } from "./steps/CooldownStep";
import { DebugGateStep } from "./steps/DebugGateStep";
import { EphemeralStep } from "./steps/EphemeralStep";
import { InstantDeferStep } from "./steps/InstantDeferStep";
import { MaintenanceStep } from "./steps/MaintenanceStep";
import { NotFoundStep } from "./steps/NotFoundStep";
import { PermissionStep } from "./steps/PermissionStep";
import { RunStep } from "./steps/RunStep";
import { UsageLogStep } from "./steps/UsageLogStep";

/**
 * The classes of the pipeline's steps, in the order that they run.
 *
 * Steps are registered in no particular order, so sort the resolved steps by
 * their class's position in this list.
 */
export const pipelineStepOrder: readonly (new (
    ...args: never[]
) => IPipelineStep)[] = [
    DebugGateStep,
    NotFoundStep,
    MaintenanceStep,
    PermissionStep,
    CooldownStep,
    UsageLogStep,
    EphemeralStep,
    InstantDeferStep,
    RunStep,
];
