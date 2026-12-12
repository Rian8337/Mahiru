import { useContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeChatInput } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { CommandHelper } from "@utils/helpers/CommandHelper";
import { container } from "tsyringe";
import { afterEach, describe, expect, it } from "vitest";

describe("CommandHelper", () => {
    afterEach(() => {
        useContainer(container);
    });

    describe("isCommandEnabled", () => {
        it("delegates to the command settings store", async () => {
            await using testContainer = await createTestContainer();

            useContainer(testContainer);

            const interaction = createFakeChatInput({
                commandName: "ping",
                guildId: "guild",
            });

            expect(CommandHelper.isCommandEnabled(interaction)).toBe(true);

            testContainer
                .resolve(dependencyTokens.legacyCommandSettingsState)
                .globallyDisabledCommands.set("ping", -1);

            expect(CommandHelper.isCommandEnabled(interaction)).toBe(false);
        });
    });
});
