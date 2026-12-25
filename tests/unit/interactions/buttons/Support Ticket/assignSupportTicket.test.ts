import { AssignSupportTicketButton } from "@interactions/buttons/Support Ticket/assignSupportTicket";
import {
    createFakeButton,
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("AssignSupportTicketButton", () => {
    function createAssignButton() {
        return createFakeButton({
            customId: "assignSupportTicket#thread",
            user: createFakeUser({ id: "u1" }),
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(AssignSupportTicketButton);

        expect(button.meta).toEqual({ cooldown: 5, replyEphemeral: true });
    });

    it("assigns the user and replies success", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(AssignSupportTicketButton);
        const interaction = createAssignButton();
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        expect(harness.service.assign).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "u1",
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully assigned you to the ticket.",
                ),
            },
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.repository.findByThreadChannel,
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(AssignSupportTicketButton);
        const interaction = createAssignButton();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.assign).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });

    it("replies with the reason when assigning fails", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(AssignSupportTicketButton);
        const interaction = createAssignButton();

        harness.service.assign.mockResolvedValue(
            createFakeFailureResult("why"),
        );

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not assign you to the ticket: %s.",
                    "why",
                ),
            },
        );
    });
});
