import { MoveSupportTicketButton } from "@interactions/buttons/Support Ticket/moveSupportTicket";
import {
    createFakeButton,
    createFakeChannel,
    createFakeChannelSelectMenu,
    createFakeFailureResult,
    createFakeForumChannel,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeSupportTicket,
    createFakeTextChannel,
    createFakeUser,
    type FakeButtonOptions,
} from "@test/fakes";
import { testConfig } from "@test/setup/testConfig";
import { ChannelType, Collection } from "discord.js";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("MoveSupportTicketButton", () => {
    function createMoveButton(options: Partial<FakeButtonOptions> = {}) {
        return createFakeButton({
            customId: "moveSupportTicket#thread",
            user: createFakeUser({ id: "author" }),
            ...options,
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);

        expect(button.meta).toEqual({ cooldown: 30, replyEphemeral: true });
    });

    it("asks for a text or forum channel for 30 seconds", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const interaction = createMoveButton();

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.findByThreadChannel,
        ).toHaveBeenCalledExactlyOnceWith("thread");
        expect(harness.prompt.askForChannel).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatWarn(
                    "Please select a channel to move the ticket to.",
                ),
            },
            [ChannelType.GuildText, ChannelType.GuildForum],
            ["author"],
            30,
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.repository.findByThreadChannel,
        );
    });

    it("moves the ticket and names the new thread", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const interaction = createMoveButton();
        const ticket = createFakeSupportTicket();
        const channel = createFakeTextChannel("target");
        const selection = createFakeChannelSelectMenu({ channels: [channel] });

        harness.repository.findByThreadChannel.mockResolvedValue(ticket);
        harness.prompt.askForChannel.mockResolvedValue(selection);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferUpdate).toHaveBeenCalledExactlyOnceWith(
            selection,
        );
        expect(harness.responder.deferUpdate).toHaveBeenCalledBefore(
            harness.service.move,
        );
        expect(harness.service.move).toHaveBeenCalledExactlyOnceWith(
            ticket,
            channel,
            "en",
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully moved the ticket to %s.",
                    "<#new-thread>",
                ),
            },
        );
    });

    it("moves the ticket to a forum channel", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const channel = createFakeForumChannel("forum");

        harness.prompt.askForChannel.mockResolvedValue(
            createFakeChannelSelectMenu({ channels: [channel] }),
        );

        await button.run(createFakeHandlerContext(createMoveButton()));

        expect(harness.service.move).toHaveBeenCalledOnce();
        expect(harness.service.move.mock.calls[0][1]).toBe(channel);
    });

    it("does nothing when nobody picks a channel", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);

        await button.run(createFakeHandlerContext(createMoveButton()));

        expect(harness.responder.deferUpdate).not.toHaveBeenCalled();
        expect(harness.service.move).not.toHaveBeenCalled();
        expect(harness.responder.reply).not.toHaveBeenCalled();
    });

    it("does nothing for another kind of channel", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const selection = createFakeChannelSelectMenu({
            channels: [createFakeChannel({ type: ChannelType.GuildVoice })],
        });

        harness.prompt.askForChannel.mockResolvedValue(selection);

        await button.run(createFakeHandlerContext(createMoveButton()));

        // The selection is still acknowledged, so Discord shows no error.
        expect(harness.responder.deferUpdate).toHaveBeenCalledExactlyOnceWith(
            selection,
        );
        expect(harness.service.move).not.toHaveBeenCalled();
        expect(harness.responder.reply).not.toHaveBeenCalled();
    });

    it("lets staff move another user's ticket", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const user = createFakeUser({ id: "staff" });
        const staffRole = createFakeRole({ id: testConfig.verifyPerm[0] });
        const interaction = createMoveButton({
            user,
            member: createFakeMember({
                user,
                roles: new Collection([[staffRole.id, staffRole]]),
            }),
        });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForChannel).toHaveBeenCalledOnce();
    });

    it("rejects a user who is neither author nor staff", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const interaction = createMoveButton({
            user: createFakeUser({ id: "stranger" }),
        });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForChannel).not.toHaveBeenCalled();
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
        const button = harness.container.resolve(MoveSupportTicketButton);
        const interaction = createMoveButton();

        harness.repository.findByThreadChannel.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForChannel).not.toHaveBeenCalled();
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
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const interaction = createMoveButton();

        harness.prompt.askForChannel.mockResolvedValue(
            createFakeChannelSelectMenu({
                channels: [createFakeTextChannel("target")],
            }),
        );
        harness.service.move.mockResolvedValue({
            result: createFakeFailureResult("why"),
            threadChannelId: "thread",
        });

        await button.run(createFakeHandlerContext(interaction));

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

    it("does nothing outside a cached guild", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(MoveSupportTicketButton);
        const interaction = createMoveButton({ guild: null });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.repository.findByThreadChannel).not.toHaveBeenCalled();
    });
});
