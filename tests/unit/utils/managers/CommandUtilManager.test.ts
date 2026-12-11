import { useContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { createTestContainer } from "@test/setup/createTestContainer";
import { CommandUtilManager } from "@utils/managers/CommandUtilManager";
import { container } from "tsyringe";
import { afterEach, describe, expect, it } from "vitest";

describe("CommandUtilManager command settings", () => {
    afterEach(() => {
        useContainer(container);
    });

    it("exposes the collections of the store of the current container", async () => {
        await using testContainer = await createTestContainer();

        useContainer(testContainer);

        const store = testContainer.resolve(
            dependencyTokens.legacyCommandSettingsState,
        );

        expect(CommandUtilManager.guildDisabledCommands).toBe(
            store.guildDisabledCommands,
        );
        expect(CommandUtilManager.channelDisabledCommands).toBe(
            store.channelDisabledCommands,
        );
        expect(CommandUtilManager.globallyDisabledCommands).toBe(
            store.globallyDisabledCommands,
        );
    });

    it("resolves both tokens to the same instance", async () => {
        await using testContainer = await createTestContainer();

        expect(
            testContainer.resolve(dependencyTokens.legacyCommandSettingsState),
        ).toBe(testContainer.resolve(dependencyTokens.commandSettingsStore));
    });

    it("reads and writes the global cooldown of the store", async () => {
        await using testContainer = await createTestContainer();

        useContainer(testContainer);

        const store = testContainer.resolve(
            dependencyTokens.legacyCommandSettingsState,
        );

        CommandUtilManager.globalCommandCooldown = 15;

        expect(store.globalCommandCooldown).toBe(15);
        expect(CommandUtilManager.globalCommandCooldown).toBe(15);
    });
});
