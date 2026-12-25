import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { TicketListSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-list";
import {
    createFakeHandlerContext,
    createFakeMember,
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

describe("TicketListSubcommand", () => {
    const other = createFakeUser({ id: "other", username: "someone" });

    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);

        expect(handler.meta).toEqual({ permissions: ["Special"] });
    });

    it("lists the user's own tickets", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);
        const interaction = createTicketCommand({
            user: createFakeUser(),
            member: createFakeMember({ displayColor: 0x123456 }),
        });
        const tickets = [createFakeSupportTicket()];

        harness.repository.listByAuthor.mockResolvedValue(tickets);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.repository.listByAuthor).toHaveBeenCalledExactlyOnceWith(
            "user",
            null,
        );
        expect(
            harness.presenter.buildListPages,
        ).toHaveBeenCalledExactlyOnceWith({
            title: "Tickets from username",
            tickets,
            author: interaction.user,
            color: 0x123456,
            language: "en",
        });
    });

    it("shows the pages to the user for two minutes", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);
        const interaction = createTicketCommand();

        harness.presenter.buildListPages.mockReturnValue([
            new EmbedBuilder().setTitle("Page 1"),
            new EmbedBuilder().setTitle("Page 2"),
        ]);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.showPages).toHaveBeenCalledExactlyOnceWith(
            interaction,
            ["author"],
            2,
            120,
            expect.any(Function),
        );
        expect(renderShownPage(harness.prompt, 1).title).toBe("Page 1");
        expect(renderShownPage(harness.prompt, 2).title).toBe("Page 2");
    });

    it("lets staff list another author's tickets", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);
        const interaction = createTicketCommand({
            ...createStaff(),
            options: { author: other },
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.repository.listByAuthor).toHaveBeenCalledExactlyOnceWith(
            "other",
            null,
        );
        expect(
            harness.presenter.buildListPages,
        ).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ title: "Tickets from someone" }),
        );
    });

    it("rejects another author's tickets for a user who is not staff", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);
        const interaction = createTicketCommand({
            options: { author: other },
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.repository.listByAuthor).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, you do not have the permission to execute this command.",
                ),
            },
        );
    });

    it("filters by status", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);
        const interaction = createTicketCommand({
            options: { status: SupportTicketStatus.closed },
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.repository.listByAuthor).toHaveBeenCalledExactlyOnceWith(
            "author",
            SupportTicketStatus.closed,
        );
    });

    it("rejects when there are no tickets", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketListSubcommand);
        const interaction = createTicketCommand();

        harness.repository.listByAuthor.mockResolvedValue([]);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.showPages).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find any tickets!",
                ),
            },
        );
    });
});
