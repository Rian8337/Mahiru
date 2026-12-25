import { UnassignSupportTicketButton } from "@interactions/buttons/Support Ticket/unassignSupportTicket";
import {
    createFakeButton,
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("UnassignSupportTicketButton", () => {
    function createUnassignButton() {
        return createFakeButton({
            customId: "unassignSupportTicket#thread",
            user: createFakeUser({ id: "u1" }),
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(UnassignSupportTicketButton);

        expect(button.meta).toEqual({ cooldown: 5, replyEphemeral: true });
    });

    it("unassigns the user and replies success", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(UnassignSupportTicketButton);
        const interaction = createUnassignButton();
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        expect(harness.service.unassign).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "u1",
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully unassigned you from the ticket.",
                ),
            },
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.repository.findByThreadChannel,
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(UnassignSupportTicketButton);
        const interaction = createUnassignButton();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.unassign).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });

    it("replies with the reason when unassigning fails", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(UnassignSupportTicketButton);
        const interaction = createUnassignButton();

        harness.service.unassign.mockResolvedValue(
            createFakeFailureResult("why"),
        );

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not unassign you from the ticket: %s.",
                    "why",
                ),
            },
        );
    });
});
