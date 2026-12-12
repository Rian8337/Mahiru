import { LegacyPromptService } from "@discord/LegacyPromptService";
import { createFakeChannelSelectMenu, createFakeChatInput } from "@test/fakes";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { SelectMenuCreator } from "@utils/creators/SelectMenuCreator";
import { ChannelType } from "discord.js";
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

    it("forwards the channel question to SelectMenuCreator unchanged", async () => {
        const selection = createFakeChannelSelectMenu({ channels: [] });
        const createChannelSelectMenu = vi
            .spyOn(SelectMenuCreator, "createChannelSelectMenu")
            .mockResolvedValue(selection);

        const interaction = createFakeChatInput({ commandName: "test" });
        const options = { content: "Where?" };

        const result = await new LegacyPromptService().askForChannel(
            interaction,
            options,
            [ChannelType.GuildText, ChannelType.GuildForum],
            ["user1", "user2"],
            30,
        );

        expect(createChannelSelectMenu).toHaveBeenCalledExactlyOnceWith(
            interaction,
            options,
            [ChannelType.GuildText, ChannelType.GuildForum],
            ["user1", "user2"],
            30,
        );
        expect(result).toBe(selection);
    });
});
