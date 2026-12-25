import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { TicketMoveSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-move";
import {
    createFakeChannel,
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
    type FakeChatInputOptions,
} from "@test/fakes";
import { ChannelType } from "discord.js";
import { describe, expect, it } from "vitest";
import {
    createStaff,
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("TicketMoveSubcommand", () => {
    const target = createFakeChannel({
        id: "target",
        type: ChannelType.GuildForum,
    });

    function createMoveCommand(options: Partial<FakeChatInputOptions> = {}) {
        return createTicketCommand({
            options: { channel: target },
            ...options,
        });
    }

    const permissionRejection =
        "I'm sorry, you do not have the permission to execute this command.";

    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);

        expect(handler.meta).toEqual({});
    });

    it("moves the ticket to the chosen channel in the user's language", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);
        const interaction = createMoveCommand();
        const ticket = createFakeSupportTicket();

        harness.service.resolveTicket.mockResolvedValue(ticket);

        await handler.run(createFakeHandlerContext(interaction, "kr"));

        expect(harness.service.move).toHaveBeenCalledExactlyOnceWith(
            ticket,
            target,
            "kr",
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.service.resolveTicket,
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully moved the ticket to %s.",
                    target.toString(),
                ),
            },
        );
    });

    it("asks for confirmation for 15 seconds", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);
        const interaction = createMoveCommand();

        await handler.run(createFakeHandlerContext(interaction));

        expect(
            harness.prompt.askForConfirmation,
        ).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatWarn(
                    "Are you sure you want to move this ticket to %s?",
                    target.toString(),
                ),
            },
            ["author"],
            15,
            "en",
        );
    });

    it("does nothing when the user declines", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);

        harness.prompt.askForConfirmation.mockResolvedValue(false);

        await handler.run(createFakeHandlerContext(createMoveCommand()));

        expect(harness.service.move).not.toHaveBeenCalled();
        expect(harness.responder.reply).not.toHaveBeenCalled();
    });

    it("rejects a closed ticket before checking the permission", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);
        const interaction = createMoveCommand({
            user: createFakeUser({ id: "stranger" }),
        });

        harness.service.resolveTicket.mockResolvedValue(
            createFakeSupportTicket({ status: SupportTicketStatus.closed }),
        );

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForConfirmation).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, the ticket is not open!",
                ),
            },
        );
    });

    it("rejects a user who is neither author nor staff", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);
        const interaction = createMoveCommand({
            user: createFakeUser({ id: "stranger" }),
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForConfirmation).not.toHaveBeenCalled();
        expect(harness.service.move).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(permissionRejection),
            },
        );
    });

    it("lets staff move another user's ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);

        await handler.run(
            createFakeHandlerContext(createMoveCommand(createStaff())),
        );

        expect(harness.service.move).toHaveBeenCalledOnce();
    });

    it("rejects when the ticket does not exist", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);
        const interaction = createMoveCommand();

        harness.service.resolveTicket.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.service.move).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });

    it("replies with the reason when moving fails", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketMoveSubcommand);
        const interaction = createMoveCommand();

        harness.service.move.mockResolvedValue({
            result: createFakeFailureResult("why"),
            threadChannelId: "thread",
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not move the ticket: %s.",
                    "why",
                ),
            },
        );
    });
});
