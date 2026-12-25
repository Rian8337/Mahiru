import { TicketUnassignSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-unassign";
import {
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import {
    createStaff,
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("TicketUnassignSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketUnassignSubcommand);

        expect(handler.meta).toEqual({ cooldown: 5 });
    });

    it("rejects a user who is not staff, before deferring or looking anything up", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketUnassignSubcommand);
        const interaction = createTicketCommand();

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.service.resolveTicket).not.toHaveBeenCalled();
        expect(harness.service.unassign).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, you do not have the permission to execute this command.",
                ),
            },
        );
    });

    it("unassigns the user", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketUnassignSubcommand);
        const interaction = createTicketCommand(createStaff());
        const ticket = createFakeSupportTicket();

        harness.service.resolveTicket.mockResolvedValue(ticket);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.service.unassign).toHaveBeenCalledExactlyOnceWith(
            ticket,
            "staff",
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.service.resolveTicket,
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully unassigned you from the ticket.",
                ),
            },
        );
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketUnassignSubcommand);
        const interaction = createTicketCommand(createStaff());

        harness.service.resolveTicket.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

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

    it("replies with the reason when it fails", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketUnassignSubcommand);
        const interaction = createTicketCommand(createStaff());

        harness.service.unassign.mockResolvedValue(
            createFakeFailureResult("why"),
        );

        await handler.run(createFakeHandlerContext(interaction));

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
