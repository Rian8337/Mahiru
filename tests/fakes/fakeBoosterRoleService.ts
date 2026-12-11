import {
    BoosterClaimAvailability,
    type IBoosterRoleService,
} from "@services/booster/IBoosterRoleService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake booster role service whose methods are all mocks.
 *
 * By default a claim is accepted, the user owns no role, and every color is
 * valid and resolves to solid black. The defaults survive `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeBoosterRoleService(): Mocked<IBoosterRoleService> {
    return {
        checkAvailability: vi.fn(async () => BoosterClaimAvailability.Ok),
        recordClaim: vi.fn(async () => undefined),
        getOwnedRoleId: vi.fn(async () => null),
        removeRecord: vi.fn(async () => undefined),
        validateColor: vi.fn(() => ({
            ok: true as const,
            colors: { primaryColor: "#000000" as const },
        })),
    };
}
