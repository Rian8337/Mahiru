import { LegacyPromptService } from "@discord/LegacyPromptService";
import {
    createFakeChannelSelectMenu,
    createFakeChatInput,
    createFakeMessage,
    createFakePagedMessage,
    createFakeStringSelectMenu,
} from "@test/fakes";
import { Manager } from "@utils/base/Manager";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { SelectMenuCreator } from "@utils/creators/SelectMenuCreator";
import { InteractionHelper } from "@utils/helpers/InteractionHelper";
import { ChannelType, EmbedBuilder } from "discord.js";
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

    it("forwards the string question to SelectMenuCreator unchanged", async () => {
        const selection = createFakeStringSelectMenu({ customId: "select" });
        const createStringSelectMenu = vi
            .spyOn(SelectMenuCreator, "createStringSelectMenu")
            .mockResolvedValue(selection);

        const interaction = createFakeChatInput({ commandName: "test" });
        const options = { content: "Which?" };
        const choices = [{ label: "One", value: "1" }];

        const result = await new LegacyPromptService().askForString(
            interaction,
            options,
            choices,
            ["user1", "user2"],
            30,
        );

        expect(createStringSelectMenu).toHaveBeenCalledExactlyOnceWith(
            interaction,
            options,
            choices,
            ["user1", "user2"],
            30,
        );
        expect(result).toBe(selection);
    });

    it("renders the first page, and other pages on request", async () => {
        const createPaging = vi
            .spyOn(MessageButtonCreator, "createLimitedButtonBasedPaging")
            .mockResolvedValue(createFakeMessage());
        const renderPage = vi.fn((page: number) => ({
            embeds: [{ title: `Page ${page.toString()}` }],
        }));
        const interaction = createFakeChatInput({ commandName: "test" });

        await new LegacyPromptService().showPages(
            interaction,
            ["u1"],
            3,
            120,
            renderPage,
        );

        expect(createPaging).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {},
            ["u1"],
            1,
            3,
            120,
            expect.any(Function),
        );

        const onPageChange = createPaging.mock.calls[0][6];
        const options = { components: [] };

        await onPageChange(options, 2);

        expect(renderPage).toHaveBeenCalledExactlyOnceWith(2);
        expect(options).toEqual({
            components: [],
            embeds: [{ title: "Page 2" }],
        });
    });

    it("shows a whole page again after switching back to it", async () => {
        const { message, bot, press } = createFakePagedMessage();
        // Built once, unlike a `renderPage` that builds a new embed every time.
        const pages = ["A", "B"].map((name) =>
            new EmbedBuilder().addFields({ name, value: "value" }),
        );

        Manager.init(bot);
        vi.spyOn(InteractionHelper, "reply").mockResolvedValue(message);

        await new LegacyPromptService().showPages(
            createFakeChatInput({ commandName: "test" }),
            ["user"],
            2,
            120,
            (page) => ({ embeds: [pages[page - 1]] }),
        );

        const second = await press("pagingNext");
        const first = await press("pagingBack");

        expect(second.embeds).toEqual([
            { fields: [{ name: "B", value: "value" }] },
        ]);
        expect(first.embeds).toEqual([
            { fields: [{ name: "A", value: "value" }] },
        ]);
        expect(first.components).toHaveLength(1);
    });
});
