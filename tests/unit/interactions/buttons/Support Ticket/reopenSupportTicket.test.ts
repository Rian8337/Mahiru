import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { ReopenSupportTicketButton } from "@interactions/buttons/Support Ticket/reopenSupportTicket";
import {
    createFakeButton,
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("ReopenSupportTicketButton", () => {
    function createReopenButton() {
        return createFakeButton({
            customId: "reopenSupportTicket#thread",
            user: createFakeUser({ id: "author" }),
        });
    }

    function createClosedTicket() {
        return createFakeSupportTicket({ status: SupportTicketStatus.closed });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(ReopenSupportTicketButton);

        expect(button.meta).toEqual({ replyEphemeral: true });
    });

    it("reopens a closed ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(ReopenSupportTicketButton);
        const interaction = createReopenButton();
        const ticket = createClosedTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        expect(harness.service.canModify).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "author",
        );
        expect(harness.service.reopen).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "en",
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully reopened the ticket.",
                ),
            },
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.repository.findByThreadChannel,
        );
    });

    it("rejects an open ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(ReopenSupportTicketButton);
        const interaction = createReopenButton();

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.reopen).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, this ticket is not closed!",
                ),
            },
        );
    });

    it("rejects a user who cannot modify the ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(ReopenSupportTicketButton);
        const interaction = createReopenButton();

        harness.repository.findByThreadChannel.mockResolvedValue(
            createClosedTicket(),
        );
        harness.service.canModify.mockReturnValue(false);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.reopen).not.toHaveBeenCalled();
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
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(ReopenSupportTicketButton);
        const interaction = createReopenButton();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.reopen).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });

    it("replies with the reason when reopening fails", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(ReopenSupportTicketButton);
        const interaction = createReopenButton();

        harness.repository.findByThreadChannel.mockResolvedValue(
            createClosedTicket(),
        );
        harness.service.reopen.mockResolvedValue(
            createFakeFailureResult("too old"),
        );

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I was unable to reopen the ticket: %s.",
                    "too old",
                ),
            },
        );
    });
});
