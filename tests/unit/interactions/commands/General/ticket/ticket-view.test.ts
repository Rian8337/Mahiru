import { TicketViewSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-view";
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
} from "./createTicketTestContainer";

describe("TicketViewSubcommand", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketViewSubcommand);

        expect(handler.meta).toEqual({ permissions: ["Special"] });
    });

    it("shows the ticket's embed", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketViewSubcommand);
        const interaction = createTicketCommand();
        const ticket = createFakeSupportTicket();

        harness.service.resolveTicket.mockResolvedValue(ticket);

        await handler.run(createFakeHandlerContext(interaction));

        expect(
            harness.presenter.buildUserEmbed,
        ).toHaveBeenCalledExactlyOnceWith(ticket, "en");
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            { embeds: [new EmbedBuilder().setTitle("Broken")] },
        );
    });

    it("lets staff view another user's ticket", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketViewSubcommand);

        await handler.run(
            createFakeHandlerContext(createTicketCommand(createStaff())),
        );

        expect(harness.presenter.buildUserEmbed).toHaveBeenCalledOnce();
    });

    it("rejects a user who is neither author nor staff", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketViewSubcommand);
        const interaction = createTicketCommand({
            user: createFakeUser({ id: "stranger" }),
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.presenter.buildUserEmbed).not.toHaveBeenCalled();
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
        const handler = harness.container.resolve(TicketViewSubcommand);
        const interaction = createTicketCommand();

        harness.service.resolveTicket.mockResolvedValue(null);

        await handler.run(createFakeHandlerContext(interaction));

        expect(harness.presenter.buildUserEmbed).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the ticket!",
                ),
            },
        );
    });
});
