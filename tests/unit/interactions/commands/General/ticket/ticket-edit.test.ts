import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { TicketEditSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-edit";
import { createFakeHandlerContext, createFakeSupportTicket } from "@test/fakes";
import { describe, expect, it } from "vitest";
import {
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("TicketEditSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketEditSubcommand);

        expect(handler.meta).toEqual({
            cooldown: 5,
            instantDeferInDebug: false,
        });
    });

    it("shows the edit modal with the ticket's text", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketEditSubcommand);
        const interaction = createTicketCommand();
        const ticket = createFakeSupportTicket();

        harness.service.resolveTicket.mockResolvedValue(ticket);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.presenter.buildModal).toHaveBeenCalledExactlyOnceWith({
            customId: "ticket-edit#thread",
            modalTitle: "Edit Ticket",
            titleLabel: "Title",
            titlePlaceholder: "Enter the title of the ticket.",
            descriptionLabel: "Description",
            descriptionPlaceholder: "Enter the description of the ticket.",
            ticket,
        });
        expect(harness.responder.showModal).toHaveBeenCalledExactlyOnceWith(
            interaction,
            harness.presenter.buildModal.mock.results[0].value,
        );
    });

    it("rejects a closed ticket before checking the permission", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketEditSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(
            createFakeSupportTicket({ status: SupportTicketStatus.closed }),
        );

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.service.canModify).not.toHaveBeenCalled();
        expect(harness.responder.showModal).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, the ticket is not open!",
                ),
            },
        );
    });

    it("rejects a user who cannot modify the ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketEditSubcommand);
        const interaction = createTicketCommand();

        harness.service.canModify.mockReturnValue(false);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.showModal).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, you do not have the permission to execute this command.",
                ),
            },
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketEditSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.showModal).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });
});
