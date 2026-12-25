import { TicketCreateSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-create";
import {
    createFakeHandlerContext,
    createFakeSupportTicketPreset,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import {
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("TicketCreateSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCreateSubcommand);

        expect(handler.meta).toEqual({
            cooldown: 30,
            instantDeferInDebug: false,
        });
    });

    it("shows the create modal without a preset", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCreateSubcommand);
        const interaction = createTicketCommand();

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.presetService.startPreset).not.toHaveBeenCalled();
        expect(harness.presenter.buildModal).toHaveBeenCalledExactlyOnceWith({
            customId: "ticket-create",
            modalTitle: "Create Ticket",
            titleLabel: "Title",
            titlePlaceholder: "Enter the title of the ticket.",
            descriptionLabel: "Description",
            descriptionPlaceholder: "Enter the description of the ticket.",
        });
        expect(harness.responder.showModal).toHaveBeenCalledExactlyOnceWith(
            interaction,
            harness.presenter.buildModal.mock.results[0].value,
        );
    });

    it("starts the whole preset", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCreateSubcommand);
        const interaction = createTicketCommand({
            options: { preset: "Account Rebind" },
        });
        const preset = createFakeSupportTicketPreset();

        harness.presetRepository.findByName.mockResolvedValue(preset);

        await handler.run(createFakeHandlerContext(interaction));

        expect(
            harness.presetRepository.findByName,
        ).toHaveBeenCalledExactlyOnceWith("Account Rebind");
        expect(
            harness.presetService.startPreset,
        ).toHaveBeenCalledExactlyOnceWith(interaction, preset);
        expect(harness.responder.showModal).not.toHaveBeenCalled();
    });

    it("rejects an unknown preset", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCreateSubcommand);
        const interaction = createTicketCommand({
            options: { preset: "Nope" },
        });

        harness.presetRepository.findByName.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.presetService.startPreset).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the preset!",
                ),
            },
        );
    });
});
