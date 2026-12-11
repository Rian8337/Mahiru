import { RoleColorType } from "@enums/interactions/RoleColorType";
import type { IBoosterRoleRepository } from "@repositories/IBoosterRoleRepository";
import {
    BoosterClaimAvailability,
    BoosterColorRejection,
} from "@services/booster/IBoosterRoleService";
import { BoosterRoleService } from "@services/booster/BoosterRoleService";
import { Constants } from "discord.js";
import { describe, expect, it, vi } from "vitest";

describe("BoosterRoleService", () => {
    function createService() {
        const repository: IBoosterRoleRepository = {
            findByDiscordId: vi.fn(async () => null),
            countRoles: vi.fn(async () => 0),
            insertRole: vi.fn(async () => undefined),
            deleteByDiscordId: vi.fn(async () => undefined),
        };

        return { repository, service: new BoosterRoleService(repository) };
    }

    describe("checkAvailability", () => {
        it("rejects a user who has already claimed", async () => {
            const { service, repository } = createService();

            vi.mocked(repository.findByDiscordId).mockResolvedValue({
                discordId: "user",
                roleId: "role",
            });

            await expect(service.checkAvailability("user")).resolves.toBe(
                BoosterClaimAvailability.AlreadyClaimed,
            );
            expect(repository.findByDiscordId).toHaveBeenCalledExactlyOnceWith(
                "user",
            );
        });

        it("rejects when 20 roles have been claimed", async () => {
            const { service, repository } = createService();

            vi.mocked(repository.countRoles).mockResolvedValue(20);

            await expect(service.checkAvailability("user")).resolves.toBe(
                BoosterClaimAvailability.LimitReached,
            );
        });

        it("accepts when 19 roles have been claimed", async () => {
            const { service, repository } = createService();

            vi.mocked(repository.countRoles).mockResolvedValue(19);

            await expect(service.checkAvailability("user")).resolves.toBe(
                BoosterClaimAvailability.Ok,
            );
        });

        it("checks run in order", async () => {
            const { service, repository } = createService();

            vi.mocked(repository.countRoles).mockResolvedValue(20);
            vi.mocked(repository.findByDiscordId).mockResolvedValue({
                discordId: "user",
                roleId: "role",
            });

            await expect(service.checkAvailability("user")).resolves.toBe(
                BoosterClaimAvailability.AlreadyClaimed,
            );
            expect(repository.countRoles).not.toHaveBeenCalled();
        });
    });

    describe("records", () => {
        it("records a claim", async () => {
            const { service, repository } = createService();

            await service.recordClaim("user", "role");

            expect(repository.insertRole).toHaveBeenCalledExactlyOnceWith({
                discordId: "user",
                roleId: "role",
            });
        });

        it("gets the id of the owned role", async () => {
            const { service, repository } = createService();

            vi.mocked(repository.findByDiscordId).mockResolvedValue({
                discordId: "user",
                roleId: "role",
            });

            await expect(service.getOwnedRoleId("user")).resolves.toBe("role");
            expect(repository.findByDiscordId).toHaveBeenCalledExactlyOnceWith(
                "user",
            );
        });

        it("has no owned role id for a user without a record", async () => {
            const { service } = createService();

            await expect(service.getOwnedRoleId("user")).resolves.toBeNull();
        });

        it("removes a record", async () => {
            const { service, repository } = createService();

            await service.removeRecord("user");

            expect(
                repository.deleteByDiscordId,
            ).toHaveBeenCalledExactlyOnceWith("user");
        });
    });

    describe("validateColor", () => {
        const { service } = createService();

        it("accepts a solid color", () => {
            expect(
                service.validateColor(
                    RoleColorType.Solid,
                    "#aBc123",
                    null,
                    false,
                ),
            ).toEqual({ ok: true, colors: { primaryColor: "#aBc123" } });
        });

        it("ignores the secondary color of a solid color", () => {
            expect(
                service.validateColor(
                    RoleColorType.Solid,
                    "#aBc123",
                    "nonsense",
                    false,
                ),
            ).toEqual({ ok: true, colors: { primaryColor: "#aBc123" } });
        });

        it("accepts a gradient when the server has enhanced colors", () => {
            expect(
                service.validateColor(
                    RoleColorType.Gradient,
                    "#111111",
                    "#222222",
                    true,
                ),
            ).toEqual({
                ok: true,
                colors: { primaryColor: "#111111", secondaryColor: "#222222" },
            });
        });

        it("accepts holographic without any given color", () => {
            expect(
                service.validateColor(
                    RoleColorType.Holographic,
                    null,
                    null,
                    true,
                ),
            ).toEqual({
                ok: true,
                colors: {
                    primaryColor: Constants.HolographicStyle.Primary,
                    secondaryColor: Constants.HolographicStyle.Secondary,
                    tertiaryColor: Constants.HolographicStyle.Tertiary,
                },
            });
        });

        it("rejects a solid color that is missing", () => {
            expect(
                service.validateColor(RoleColorType.Solid, null, null, false),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.MissingSolidColor,
            });
            expect(
                service.validateColor(RoleColorType.Solid, "", null, false),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.MissingSolidColor,
            });
        });

        it("rejects a solid color that is not a hex code", () => {
            expect(
                service.validateColor(RoleColorType.Solid, "red", null, false),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.InvalidSolidColor,
            });
        });

        it("rejects a gradient without enhanced colors, before checking its colors", () => {
            expect(
                service.validateColor(
                    RoleColorType.Gradient,
                    null,
                    null,
                    false,
                ),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.EnhancedColorsDisabled,
            });
        });

        it("rejects holographic without enhanced colors", () => {
            expect(
                service.validateColor(
                    RoleColorType.Holographic,
                    null,
                    null,
                    false,
                ),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.EnhancedColorsDisabled,
            });
        });

        it.each([
            ["#111111", null],
            [null, "#222222"],
            ["", "#222222"],
        ])(
            "rejects a gradient with a missing color (%s, %s)",
            (primary, secondary) => {
                expect(
                    service.validateColor(
                        RoleColorType.Gradient,
                        primary,
                        secondary,
                        true,
                    ),
                ).toEqual({
                    ok: false,
                    reason: BoosterColorRejection.MissingGradientColors,
                });
            },
        );

        it("rejects a gradient whose primary color is not a hex code", () => {
            expect(
                service.validateColor(
                    RoleColorType.Gradient,
                    "red",
                    "#222222",
                    true,
                ),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.InvalidGradientPrimaryColor,
            });
        });

        it("rejects a gradient whose secondary color is not a hex code", () => {
            expect(
                service.validateColor(
                    RoleColorType.Gradient,
                    "#111111",
                    "blue",
                    true,
                ),
            ).toEqual({
                ok: false,
                reason: BoosterColorRejection.InvalidGradientSecondaryColor,
            });
        });
    });
});
