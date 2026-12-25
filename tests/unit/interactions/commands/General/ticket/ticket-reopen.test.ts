import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { TicketReopenSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-reopen";
import {
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import {
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("TicketReopenSubcommand", () => {
    const closedTicket = createFakeSupportTicket({
        status: SupportTicketStatus.closed,
    });

    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketReopenSubcommand);

        expect(handler.meta).toEqual({ permissions: ["Speak"] });
    });

    it("reopens a closed ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketReopenSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(closedTicket);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.service.reopen).toHaveBeenCalledExactlyOnceWith(
            closedTicket,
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
    });

    it("rejects an open ticket before checking the permission", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketReopenSubcommand);
        const interaction = createTicketCommand();

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.service.canModify).not.toHaveBeenCalled();
        expect(harness.service.reopen).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, the ticket is already open!",
                ),
            },
        );
    });

    it("rejects a user who cannot modify the ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketReopenSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(closedTicket);
        harness.service.canModify.mockReturnValue(false);

        await handler.run(createFakeHandlerContext(interaction));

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
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketReopenSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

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

    it("replies with the reason when it fails", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketReopenSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(
            createFakeSupportTicket({ status: SupportTicketStatus.closed }),
        );
        harness.service.reopen.mockResolvedValue(
            createFakeFailureResult("why"),
        );

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I was unable to reopen the ticket: %s.",
                    "why",
                ),
            },
        );
    });
});
