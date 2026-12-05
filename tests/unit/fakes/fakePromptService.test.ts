import { createFakeChatInput, createFakePromptService } from "@test/fakes";
import { describe, expect, it, vi } from "vitest";

describe("createFakePromptService", () => {
    const interaction = createFakeChatInput({ commandName: "test" });

    it("makes askForConfirmation a mock", () => {
        expect(
            vi.isMockFunction(createFakePromptService().askForConfirmation),
        ).toBe(true);
    });

    it("confirms by default", async () => {
        const prompt = createFakePromptService();

        await expect(
            prompt.askForConfirmation(interaction, {}, ["user"], 30, "en"),
        ).resolves.toBe(true);
    });

    it("records calls", async () => {
        const prompt = createFakePromptService();

        await prompt.askForConfirmation(
            interaction,
            { content: "Sure?" },
            ["user"],
            30,
            "en",
        );

        expect(prompt.askForConfirmation).toHaveBeenCalledExactlyOnceWith(
            interaction,
            { content: "Sure?" },
            ["user"],
            30,
            "en",
        );
    });

    it("keeps its default after the mocks are reset", async () => {
        const prompt = createFakePromptService();

        vi.resetAllMocks();

        await expect(
            prompt.askForConfirmation(interaction, {}, ["user"], 30, "en"),
        ).resolves.toBe(true);
    });

    it("allows the default to be overridden per call", async () => {
        const prompt = createFakePromptService();

        prompt.askForConfirmation.mockResolvedValueOnce(false);

        await expect(
            prompt.askForConfirmation(interaction, {}, ["user"], 30, "en"),
        ).resolves.toBe(false);
        await expect(
            prompt.askForConfirmation(interaction, {}, ["user"], 30, "en"),
        ).resolves.toBe(true);
    });
});
