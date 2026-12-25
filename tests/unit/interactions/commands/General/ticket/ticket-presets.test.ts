import { TicketPresetsSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-presets";
import {
    createFakeHandlerContext,
    createFakeSupportTicketPreset,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import {
    createTicketCommand,
    createTicketTestContainer,
    renderShownPage,
} from "./createTicketTestContainer";

describe("TicketPresetsSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketPresetsSubcommand);

        expect(handler.meta).toEqual({});
    });

    it("lists the presets", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketPresetsSubcommand);
        const interaction = createTicketCommand();

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.showPages).toHaveBeenCalledExactlyOnceWith(
            interaction,
            ["author"],
            1,
            90,
            expect.any(Function),
        );
        expect(renderShownPage(harness.prompt, 1)).toMatchObject({
            title: "Ticket Presets",
            description: "**ID**: 1\nAccount Rebind",
        });
    });

    it("shows five presets per page", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketPresetsSubcommand);

        harness.presetRepository.listPresets.mockResolvedValue(
            Array.from({ length: 6 }, (_, index) =>
                createFakeSupportTicketPreset({
                    id: index + 1,
                    name: `Preset ${(index + 1).toString()}`,
                }),
            ),
        );

        await handler.run(createFakeHandlerContext(createTicketCommand()));

        expect(harness.prompt.showPages.mock.calls[0][2]).toBe(2);
        expect(renderShownPage(harness.prompt, 2).description).toBe(
            "**ID**: 6\nPreset 6",
        );
    });

    it("rejects when there are no presets", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketPresetsSubcommand);
        const interaction = createTicketCommand();

        harness.presetRepository.listPresets.mockResolvedValue([]);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.showPages).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, there are no ticket presets as of now!",
                ),
            },
        );
    });
});
