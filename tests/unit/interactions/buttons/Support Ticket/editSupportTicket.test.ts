import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { EditSupportTicketButton } from "@interactions/buttons/Support Ticket/editSupportTicket";
import {
    createFakeButton,
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("EditSupportTicketButton", () => {
    function createEditButton() {
        return createFakeButton({
            customId: "editSupportTicket#thread",
            user: createFakeUser({ id: "author" }),
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(EditSupportTicketButton);

        expect(button.meta).toEqual({
            cooldown: 5,
            replyEphemeral: true,
            instantDeferInDebug: false,
        });
    });

    it("shows the modal filled with the ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(EditSupportTicketButton);
        const interaction = createEditButton();
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        // A modal cannot be shown after a deferral.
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

    it("asks the service whether the user can modify the ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(EditSupportTicketButton);
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await button.run(createFakeHandlerContext(createEditButton()));

        expect(harness.service.canModify).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "author",
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(EditSupportTicketButton);
        const interaction = createEditButton();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.showModal).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket that is associated to this channel!",
                ),
            },
        );
    });

    it("rejects a closed ticket before looking at permissions", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(EditSupportTicketButton);
        const interaction = createEditButton();

        harness.repository.findByThreadChannel.mockResolvedValue(
            createFakeSupportTicket({ status: SupportTicketStatus.closed }),
        );
        harness.service.canModify.mockReturnValue(false);

        await button.run(createFakeHandlerContext(interaction));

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
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(EditSupportTicketButton);
        const interaction = createEditButton();

        harness.service.canModify.mockReturnValue(false);

        await button.run(createFakeHandlerContext(interaction));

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
});
