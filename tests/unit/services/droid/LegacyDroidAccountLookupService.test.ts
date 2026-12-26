import { LegacyDroidAccountLookupService } from "@services/droid/LegacyDroidAccountLookupService";
import { createFakeOfficialUser, createFakePlayer } from "@test/fakes";
import { DroidHelper } from "@utils/helpers/DroidHelper";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("LegacyDroidAccountLookupService", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("returns the ID and email of the player", async () => {
        const getPlayer = vi
            .spyOn(DroidHelper, "getPlayer")
            .mockResolvedValue(
                createFakeOfficialUser({ id: 51076, email: "a@b.c" }),
            );

        await expect(
            new LegacyDroidAccountLookupService().findByUsername("name"),
        ).resolves.toEqual({ id: 51076, email: "a@b.c" });
        expect(getPlayer).toHaveBeenCalledExactlyOnceWith("name", [
            "id",
            "email",
        ]);
    });

    it("returns null when there is no player", async () => {
        vi.spyOn(DroidHelper, "getPlayer").mockResolvedValue(null);

        await expect(
            new LegacyDroidAccountLookupService().findByUsername("name"),
        ).resolves.toBeNull();
    });

    // Debug mode reads the osu!droid API, which gives no email.
    it("returns null for a player from the osu!droid API", async () => {
        vi.spyOn(DroidHelper, "getPlayer").mockResolvedValue(
            createFakePlayer(),
        );

        await expect(
            new LegacyDroidAccountLookupService().findByUsername("name"),
        ).resolves.toBeNull();
    });
});
