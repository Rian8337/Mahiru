import { TicketEditModal } from "@interactions/modals/Support Ticket/ticket-edit";
import {
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeModal,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { createSupportTicketTestContainer } from "@test/unit/interactions/buttons/Support Ticket/createSupportTicketTestContainer";
import { describe, expect, it } from "vitest";

describe("TicketEditModal", () => {
    function createEditModal() {
        return createFakeModal({
            customId: "ticket-edit#thread",
            fields: { title: "New", description: "Text" },
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const modal = harness.container.resolve(TicketEditModal);

        expect(modal.meta).toEqual({ replyEphemeral: true });
    });

    it("edits the ticket and replies success", async () => {
        await using harness = await createSupportTicketTestContainer();
        const modal = harness.container.resolve(TicketEditModal);
        const interaction = createEditModal();
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await modal.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        expect(harness.service.edit).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "New",
            "Text",
            "en",
        );
        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully edited your ticket.",
                ),
            },
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createSupportTicketTestContainer();
        const modal = harness.container.resolve(TicketEditModal);
        const interaction = createEditModal();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await modal.run(createFakeHandlerContext(interaction));

        expect(harness.service.edit).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });

    it("rejects a user who cannot modify the ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const modal = harness.container.resolve(TicketEditModal);
        const interaction = createFakeModal({
            customId: "ticket-edit#thread",
            user: createFakeUser({ id: "stranger" }),
            fields: { title: "New", description: "Text" },
        });
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);
        harness.service.canModify.mockReturnValue(false);

        await modal.run(createFakeHandlerContext(interaction));

        expect(harness.service.canModify).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "stranger",
        );
        expect(harness.service.edit).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, you do not have the permission to execute this command.",
                ),
            },
        );
    });

    it("returns the typed text when editing fails", async () => {
        await using harness = await createSupportTicketTestContainer();
        const modal = harness.container.resolve(TicketEditModal);
        const interaction = createEditModal();

        harness.service.edit.mockResolvedValue(
            createFakeFailureResult("not open"),
        );

        await modal.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I was unable to edit the ticket. For copying convenience, here were your title and description:\n\nTitle:\n> %s\n\n\"Description:\n> %s",
                    "New",
                    "Text",
                ),
            },
        );
    });
});
