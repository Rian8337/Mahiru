import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { TicketAssignedSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-assigned";
import {
    createFakeHandlerContext,
    createFakeSupportTicket,
    createFakeUser,
} from "@test/fakes";
import { EmbedBuilder } from "discord.js";
import { describe, expect, it } from "vitest";
import {
    createStaff,
    createTicketCommand,
    createTicketTestContainer,
    renderShownPage,
} from "./createTicketTestContainer";

describe("TicketAssignedSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAssignedSubcommand);

        expect(handler.meta).toEqual({ permissions: ["Special"] });
    });

    it("lists tickets with the same number from different authors", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAssignedSubcommand);
        const interaction = createTicketCommand(
            createStaff(undefined, 0x123456),
        );
        const tickets = [
            createFakeSupportTicket({ authorId: "a", title: "A" }),
            createFakeSupportTicket({ authorId: "b", title: "B" }),
        ];

        harness.repository.listByAssignee.mockResolvedValue(tickets);

        await handler.run(createFakeHandlerContext(interaction));

        expect(
            harness.presenter.buildListPages,
        ).toHaveBeenCalledExactlyOnceWith({
            title: "Assigned Tickets",
            tickets,
            author: interaction.user,
            color: 0x123456,
            language: "en",
        });
    });

    it("shows the pages to the user for two minutes", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAssignedSubcommand);
        const interaction = createTicketCommand(createStaff());

        harness.presenter.buildListPages.mockReturnValue([
            new EmbedBuilder().setTitle("Page 1"),
            new EmbedBuilder().setTitle("Page 2"),
        ]);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.showPages).toHaveBeenCalledExactlyOnceWith(
            interaction,
            ["staff"],
            2,
            120,
            expect.any(Function),
        );
        expect(renderShownPage(harness.prompt, 1).title).toBe("Page 1");
        expect(renderShownPage(harness.prompt, 2).title).toBe("Page 2");
    });

    it("filters by author and status", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAssignedSubcommand);
        const interaction = createTicketCommand({
            ...createStaff(),
            options: {
                author: createFakeUser({ id: "a" }),
                status: SupportTicketStatus.open,
            },
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(
            harness.repository.listByAssignee,
        ).toHaveBeenCalledExactlyOnceWith("staff", {
            authorId: "a",
            status: SupportTicketStatus.open,
        });
    });

    it("rejects a user who is not staff", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAssignedSubcommand);
        const interaction = createTicketCommand();

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).not.toHaveBeenCalled();
        expect(harness.repository.listByAssignee).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, you do not have the permission to execute this command.",
                ),
            },
        );
    });

    it("rejects when nothing is assigned", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAssignedSubcommand);
        const interaction = createTicketCommand(createStaff());

        harness.repository.listByAssignee.mockResolvedValue([]);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.showPages).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, you do not have any assigned tickets that match your filter!",
                ),
            },
        );
    });
});
