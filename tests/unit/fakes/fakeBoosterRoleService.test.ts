import { RoleColorType } from "@enums/interactions/RoleColorType";
import { BoosterClaimAvailability } from "@services/booster/IBoosterRoleService";
import { createFakeBoosterRoleService } from "@test/fakes";
import { describe, expect, it } from "vitest";

describe("createFakeBoosterRoleService", () => {
    it("accepts a claim, owns no role and accepts any color by default", async () => {
        const service = createFakeBoosterRoleService();

        await expect(service.checkAvailability("u1")).resolves.toBe(
            BoosterClaimAvailability.Ok,
        );
        await expect(service.getOwnedRoleId("u1")).resolves.toBeNull();
        await expect(service.recordClaim("u1", "r1")).resolves.toBeUndefined();
        await expect(service.removeRecord("u1")).resolves.toBeUndefined();
        expect(
            service.validateColor(RoleColorType.Solid, null, null, false),
        ).toEqual({ ok: true, colors: { primaryColor: "#000000" } });
    });
});
