import { dependencyTokens } from "@dependencies/tokens";
import { LocaleHelper } from "@utils/helpers/LocaleHelper";
import { AnniversaryTriviaManager } from "@utils/managers/AnniversaryTriviaManager";
import { CommandUtilManager } from "@utils/managers/CommandUtilManager";
import { LoungeLockManager } from "@utils/managers/LoungeLockManager";
import { ProfileManager } from "@utils/managers/ProfileManager";
import { PunishmentManager } from "@utils/managers/PunishmentManager";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it, vi } from "vitest";

describe("LegacyStartup", () => {
    it("loads the locales", async () => {
        await using container = await createTestContainer();

        const loadLocales = vi
            .spyOn(LocaleHelper, "loadLocales")
            .mockResolvedValue();

        await container.resolve(dependencyTokens.legacyStartup).loadLocales();

        expect(loadLocales).toHaveBeenCalledTimes(1);
    });

    it("loads the anniversary trivia", async () => {
        await using container = await createTestContainer();

        const init = vi
            .spyOn(AnniversaryTriviaManager, "init")
            .mockResolvedValue();

        await container
            .resolve(dependencyTokens.legacyStartup)
            .loadAnniversaryTrivia();

        expect(init).toHaveBeenCalledTimes(1);
    });

    it("initializes the utilities in order", async () => {
        await using container = await createTestContainer();

        const calls: string[] = [];

        vi.spyOn(ProfileManager, "init").mockImplementation(() => {
            calls.push("profile");
        });

        vi.spyOn(CommandUtilManager, "init").mockImplementation(async () => {
            calls.push("commandUtil");
        });

        vi.spyOn(LoungeLockManager, "init").mockImplementation(async () => {
            calls.push("loungeLock");
        });

        vi.spyOn(PunishmentManager, "init").mockImplementation(async () => {
            calls.push("punishment");
        });

        await container.resolve(dependencyTokens.legacyStartup).initUtilities();

        expect(calls).toEqual([
            "profile",
            "commandUtil",
            "loungeLock",
            "punishment",
        ]);
    });
});
