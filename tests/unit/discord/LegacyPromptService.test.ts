import { LegacyPromptService } from "@discord/LegacyPromptService";
import { createFakeChatInput } from "@test/fakes";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("LegacyPromptService", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("forwards the confirmation to MessageButtonCreator unchanged", async () => {
        const createConfirmation = vi
            .spyOn(MessageButtonCreator, "createConfirmation")
            .mockResolvedValue(false);

        const interaction = createFakeChatInput({ commandName: "test" });
        const options = { content: "Are you sure?" };

        const result = await new LegacyPromptService().askForConfirmation(
            interaction,
            options,
            ["user1", "user2"],
            30,
            "kr",
        );

        expect(createConfirmation).toHaveBeenCalledExactlyOnceWith(
            interaction,
            options,
            ["user1", "user2"],
            30,
            "kr",
        );
        expect(result).toBe(false);
    });
});
