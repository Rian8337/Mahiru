import { CloseSupportTicketButton } from "@interactions/buttons/Support Ticket/closeSupportTicket";
import {
    createFakeButton,
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeSupportTicket,
    createFakeUser,
    type FakeButtonOptions,
} from "@test/fakes";
import { testConfig } from "@test/setup/testConfig";
import { Collection } from "discord.js";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("CloseSupportTicketButton", () => {
    function createCloseButton(options: Partial<FakeButtonOptions> = {}) {
        return createFakeButton({
            customId: "closeSupportTicket#thread",
            user: createFakeUser({ id: "author" }),
            ...options,
        });
    }

    const permissionRejection =
        "I'm sorry, you do not have the permission to execute this command.";

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);

        expect(button.meta).toEqual({ replyEphemeral: true });
    });

    it("lets the author close the ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);
        const interaction = createCloseButton();
        const ticket = createFakeSupportTicket();

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        expect(harness.service.close).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "en",
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully closed the ticket.",
                ),
            },
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.repository.findByThreadChannel,
        );
    });

    it("lets staff close another user's ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);
        const user = createFakeUser({ id: "staff" });
        const staffRole = createFakeRole({ id: testConfig.verifyPerm[0] });
        const interaction = createCloseButton({
            user,
            member: createFakeMember({
                user,
                roles: new Collection([[staffRole.id, staffRole]]),
            }),
        });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.close).toHaveBeenCalledOnce();
    });

    it("rejects a user who is neither author nor staff", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);
        const interaction = createCloseButton({
            user: createFakeUser({ id: "stranger" }),
        });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.close).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(permissionRejection),
            },
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);
        const interaction = createCloseButton();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.service.close).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });

    it("replies with the reason when closing fails", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);
        const interaction = createCloseButton();

        harness.service.close.mockResolvedValue(createFakeFailureResult("why"));

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I was unable to close the ticket: %s.",
                    "why",
                ),
            },
        );
    });

    it("does nothing outside a cached guild", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CloseSupportTicketButton);
        const interaction = createCloseButton({ guild: null });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.repository.findByThreadChannel).not.toHaveBeenCalled();
    });
});
