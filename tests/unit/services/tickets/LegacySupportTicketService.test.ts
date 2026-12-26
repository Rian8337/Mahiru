import { Config } from "@core/Config";
import { SupportTicket } from "@database/utils/aliceDb/SupportTicket";
import { LegacySupportTicketService } from "@services/tickets/LegacySupportTicketService";
import {
    createFakeSuccessResult,
    createFakeSupportTicket,
    createFakeSupportTicketRepository,
    createFakeTextChannel,
} from "@test/fakes";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("LegacySupportTicketService", () => {
    function createService() {
        return new LegacySupportTicketService(
            createFakeSupportTicketRepository(),
        );
    }

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("assigns through SupportTicket, without a language", async () => {
        const assign = vi
            .spyOn(SupportTicket.prototype, "assign")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().assign(createFakeSupportTicket(), "u1");

        expect(assign).toHaveBeenCalledExactlyOnceWith("u1");
        expect(assign.mock.contexts[0]).toMatchObject({
            id: 1,
            authorId: "author",
        });
    });

    it("unassigns through SupportTicket, without a language", async () => {
        const unassign = vi
            .spyOn(SupportTicket.prototype, "unassign")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().unassign(createFakeSupportTicket(), "u1");

        expect(unassign).toHaveBeenCalledExactlyOnceWith("u1");
        expect(unassign.mock.contexts[0]).toMatchObject({
            id: 1,
            authorId: "author",
        });
    });

    it("closes through SupportTicket, in the given language", async () => {
        const close = vi
            .spyOn(SupportTicket.prototype, "close")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().close(createFakeSupportTicket(), "kr");

        expect(close).toHaveBeenCalledExactlyOnceWith("kr");
        expect(close.mock.contexts[0]).toMatchObject({ id: 1 });
    });

    it("reopens through SupportTicket, in the given language", async () => {
        const reopen = vi
            .spyOn(SupportTicket.prototype, "reopen")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().reopen(createFakeSupportTicket(), "kr");

        expect(reopen).toHaveBeenCalledExactlyOnceWith("kr");
        expect(reopen.mock.contexts[0]).toMatchObject({ id: 1 });
    });

    it("edits through SupportTicket, in the given language", async () => {
        const edit = vi
            .spyOn(SupportTicket.prototype, "edit")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().edit(
            createFakeSupportTicket(),
            "New",
            "Text",
            "kr",
        );

        expect(edit).toHaveBeenCalledExactlyOnceWith("New", "Text", "kr");
        expect(edit.mock.contexts[0]).toMatchObject({ id: 1 });
    });

    it("returns the thread the ticket moved to", async () => {
        const move = vi
            .spyOn(SupportTicket.prototype, "move")
            .mockImplementation(async function (this: SupportTicket) {
                this.threadChannelId = "new-thread";

                return createFakeSuccessResult();
            });
        const ticket = createFakeSupportTicket();
        const channel = createFakeTextChannel("target");

        const moved = await createService().move(ticket, channel, "kr");

        expect(move).toHaveBeenCalledExactlyOnceWith(channel, "kr");
        expect(moved.threadChannelId).toBe("new-thread");
        expect(moved.result.success).toBe(true);
        expect(ticket.threadChannelId).toBe("thread");
    });

    it("lets the author and bot owners modify a ticket, and nobody else", () => {
        const service = createService();
        const ticket = createFakeSupportTicket();

        expect(service.canModify(ticket, "author")).toBe(true);
        expect(service.canModify(ticket, Config.botOwners[0])).toBe(true);
        expect(service.canModify(ticket, "stranger")).toBe(false);
    });

    it("creates through SupportTicket with the assignees and the preset", async () => {
        const create = vi
            .spyOn(SupportTicket, "create")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().create("author", "Title", "Text", "kr", {
            assigneeIds: ["staff"],
            presetId: 1,
        });

        expect(create).toHaveBeenCalledExactlyOnceWith(
            "author",
            "Title",
            "Text",
            ["staff"],
            1,
            "kr",
        );
    });

    it("creates without assignees or a preset by default", async () => {
        const create = vi
            .spyOn(SupportTicket, "create")
            .mockResolvedValue(createFakeSuccessResult());

        await createService().create("author", "Title", "Text", "kr");

        expect(create).toHaveBeenCalledExactlyOnceWith(
            "author",
            "Title",
            "Text",
            undefined,
            undefined,
            "kr",
        );
    });

    describe("resolveTicket", () => {
        it("finds by author and number when both are given", async () => {
            const repository = createFakeSupportTicketRepository();
            const service = new LegacySupportTicketService(repository);
            const ticket = createFakeSupportTicket({ authorId: "a", id: 3 });

            repository.findByAuthor.mockResolvedValue(ticket);

            await expect(
                service.resolveTicket({
                    channelId: "current",
                    authorId: "a",
                    ticketId: 3,
                }),
            ).resolves.toBe(ticket);
            expect(repository.findByAuthor).toHaveBeenCalledExactlyOnceWith(
                "a",
                3,
            );
            expect(repository.findByThreadChannel).not.toHaveBeenCalled();
        });

        it.each([
            { name: "neither is given", reference: {} },
            { name: "only the author is given", reference: { authorId: "a" } },
            { name: "only the number is given", reference: { ticketId: 3 } },
            {
                name: "the author is null",
                reference: { authorId: null, ticketId: 3 },
            },
            {
                name: "the number is null",
                reference: { authorId: "a", ticketId: null },
            },
        ])("finds by the channel when $name", async ({ reference }) => {
            const repository = createFakeSupportTicketRepository();
            const service = new LegacySupportTicketService(repository);
            const ticket = createFakeSupportTicket();

            repository.findByThreadChannel.mockResolvedValue(ticket);

            await expect(
                service.resolveTicket({ channelId: "current", ...reference }),
            ).resolves.toBe(ticket);
            expect(
                repository.findByThreadChannel,
            ).toHaveBeenCalledExactlyOnceWith("current");
            expect(repository.findByAuthor).not.toHaveBeenCalled();
        });

        it("resolves null when there is no ticket", async () => {
            const repository = createFakeSupportTicketRepository();
            const service = new LegacySupportTicketService(repository);

            repository.findByThreadChannel.mockResolvedValue(null);

            await expect(
                service.resolveTicket({ channelId: "current" }),
            ).resolves.toBeNull();
        });
    });
});
