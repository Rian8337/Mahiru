import { SupportTicketGuidePresenter } from "@discord/tickets/SupportTicketGuidePresenter";
import { I18nService } from "@services/i18n/I18nService";
import { createFakeUser } from "@test/fakes";
import { ButtonStyle } from "discord.js";
import { describe, expect, it } from "vitest";

describe("SupportTicketGuidePresenter", () => {
    function buildPage(customId: string) {
        return new SupportTicketGuidePresenter(new I18nService()).buildPage({
            customId,
            title: "Title",
            description: "Description",
            author: createFakeUser({ id: "u1", username: "name" }),
            color: 255,
            language: "en",
        });
    }

    it("builds the embed of the page", () => {
        const { embeds } = buildPage("supportTicketGuideHome");

        expect(embeds).toHaveLength(1);
        expect(embeds[0].toJSON()).toMatchObject({
            title: "Title",
            description: "Description",
            color: 255,
            author: { name: "name" },
        });
    });

    it("builds one row with the button of each page, in order", () => {
        const { components } = buildPage("supportTicketGuidePurpose");

        expect(components).toHaveLength(1);
        expect(components[0].toJSON().components).toMatchObject([
            {
                custom_id: "supportTicketGuideHome",
                style: ButtonStyle.Primary,
                emoji: { name: "🏠" },
                label: "Home",
            },
            {
                custom_id: "supportTicketGuidePurpose",
                style: ButtonStyle.Secondary,
                emoji: { name: "🔧" },
                label: "Purpose",
            },
            {
                custom_id: "supportTicketGuideCreation",
                style: ButtonStyle.Secondary,
                emoji: { name: "📝" },
                label: "Writing a Ticket",
            },
            {
                custom_id: "supportTicketGuidePresets",
                style: ButtonStyle.Secondary,
                emoji: { name: "📑" },
                label: "Ticket Presets",
            },
            {
                custom_id: "supportTicketGuideDosDonts",
                style: ButtonStyle.Secondary,
                emoji: { name: "📑" },
                label: "DOs and DON'Ts",
            },
        ]);
    });

    it.each([
        ["initialSupportTicketGuide", "supportTicketGuideHome"],
        ["supportTicketGuideHome", "supportTicketGuideHome"],
        ["supportTicketGuidePurpose", "supportTicketGuidePurpose"],
        ["supportTicketGuideCreation", "supportTicketGuideCreation"],
        ["supportTicketGuidePresets", "supportTicketGuidePresets"],
        ["supportTicketGuideDosDonts", "supportTicketGuideDosDonts"],
    ])("disables only the current page's button on %s", (customId, current) => {
        const row = buildPage(customId).components[0];

        const disabled = row.components
            .map((button) => button.toJSON())
            .filter((button) => button.disabled)
            .map((button) => ("custom_id" in button ? button.custom_id : null));

        expect(disabled).toEqual([current]);
    });
});
