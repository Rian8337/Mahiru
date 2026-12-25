import { TicketCloseSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-close";
import {
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import {
    createStaff,
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("TicketCloseSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCloseSubcommand);

        expect(handler.meta).toEqual({ permissions: ["Special"] });
    });

    it("lets the author close the ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCloseSubcommand);
        const interaction = createTicketCommand();
        const ticket = createFakeSupportTicket();

        harness.service.resolveTicket.mockResolvedValue(ticket);

        await handler.run(createFakeHandlerContext(interaction));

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
    });

    it("lets staff close another user's ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCloseSubcommand);

        await handler.run(
            createFakeHandlerContext(createTicketCommand(createStaff())),
        );

        expect(harness.service.close).toHaveBeenCalledOnce();
    });

    it("rejects a user who is neither author nor staff", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCloseSubcommand);
        const interaction = createTicketCommand({
            user: createFakeUser({ id: "stranger" }),
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.service.close).not.toHaveBeenCalled();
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
        const handler = harness.container.resolve(TicketCloseSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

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

    it("replies with the reason when it fails", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketCloseSubcommand);
        const interaction = createTicketCommand();

        harness.service.close.mockResolvedValue(createFakeFailureResult("why"));

        await handler.run(createFakeHandlerContext(interaction));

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
});
