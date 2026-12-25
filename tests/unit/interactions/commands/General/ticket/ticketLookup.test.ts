import type { ISubcommandInteractionHandler } from "@core/interactions/handlers";
import { TicketAssignSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-assign";
import { TicketCloseSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-close";
import { TicketEditSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-edit";
import { TicketMoveSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-move";
import { TicketReopenSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-reopen";
import { TicketUnassignSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-unassign";
import { TicketViewSubcommand } from "@interactions/commands/General/ticket/subcommands/ticket-view";
import {
    createFakeChannel,
    createFakeHandlerContext,
    createFakeTextChannel,
    createFakeUser,
} from "@test/fakes";
import type { InjectionToken } from "tsyringe";
import { describe, expect, it } from "vitest";
import {
    createStaff,
    createTicketCommand,
    createTicketTestContainer,
} from "./createTicketTestContainer";

describe("ticket lookup of the subcommands", () => {
    const subcommands: InjectionToken<ISubcommandInteractionHandler>[] = [
        TicketAssignSubcommand,
        TicketCloseSubcommand,
        TicketEditSubcommand,
        TicketMoveSubcommand,
        TicketReopenSubcommand,
        TicketUnassignSubcommand,
        TicketViewSubcommand,
    ];

    it.each(subcommands)(
        "%o looks up the ticket of the given options",
        async (subcommand) => {
            await using harness = await createTicketTestContainer();
            const handler = harness.container.resolve(subcommand);
            const interaction = createTicketCommand({
                ...createStaff(),
                channel: createFakeChannel({ id: "current" }),
                options: {
                    author: createFakeUser({ id: "a" }),
                    id: 3,
                    channel: createFakeTextChannel("target"),
                },
            });

            harness.service.resolveTicket.mockResolvedValue(null);

            await handler.run(createFakeHandlerContext(interaction));

            expect(
                harness.service.resolveTicket,
            ).toHaveBeenCalledExactlyOnceWith({
                channelId: "current",
                authorId: "a",
                ticketId: 3,
            });
        },
    );

    it.each(subcommands)(
        "%o leaves out options that are not given",
        async (subcommand) => {
            await using harness = await createTicketTestContainer();
            const handler = harness.container.resolve(subcommand);
            const interaction = createTicketCommand({
                ...createStaff(),
                channel: createFakeChannel({ id: "current" }),
                options: { channel: createFakeTextChannel("target") },
            });

            harness.service.resolveTicket.mockResolvedValue(null);

            await handler.run(createFakeHandlerContext(interaction));

            expect(
                harness.service.resolveTicket,
            ).toHaveBeenCalledExactlyOnceWith({
                channelId: "current",
                authorId: undefined,
                ticketId: null,
            });
        },
    );
});
