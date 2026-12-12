import { Config } from "@core/Config";
import { SupportTicket } from "@database/utils/aliceDb/SupportTicket";
import { LegacySupportTicketService } from "@services/tickets/LegacySupportTicketService";
import {
    createFakeSuccessResult,
    createFakeSupportTicket,
    createFakeTextChannel,
} from "@test/fakes";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("LegacySupportTicketService", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("assigns through SupportTicket, without a language", async () => {
        const assign = vi
            .spyOn(SupportTicket.prototype, "assign")
            .mockResolvedValue(createFakeSuccessResult());

        await new LegacySupportTicketService().assign(
            createFakeSupportTicket(),
            "u1",
        );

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

        await new LegacySupportTicketService().unassign(
            createFakeSupportTicket(),
            "u1",
        );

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

        await new LegacySupportTicketService().close(
            createFakeSupportTicket(),
            "kr",
        );

        expect(close).toHaveBeenCalledExactlyOnceWith("kr");
        expect(close.mock.contexts[0]).toMatchObject({ id: 1 });
    });

    it("reopens through SupportTicket, in the given language", async () => {
        const reopen = vi
            .spyOn(SupportTicket.prototype, "reopen")
            .mockResolvedValue(createFakeSuccessResult());

        await new LegacySupportTicketService().reopen(
            createFakeSupportTicket(),
            "kr",
        );

        expect(reopen).toHaveBeenCalledExactlyOnceWith("kr");
        expect(reopen.mock.contexts[0]).toMatchObject({ id: 1 });
    });

    it("edits through SupportTicket, in the given language", async () => {
        const edit = vi
            .spyOn(SupportTicket.prototype, "edit")
            .mockResolvedValue(createFakeSuccessResult());

        await new LegacySupportTicketService().edit(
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

        const moved = await new LegacySupportTicketService().move(
            ticket,
            channel,
            "kr",
        );

        expect(move).toHaveBeenCalledExactlyOnceWith(channel, "kr");
        expect(moved.threadChannelId).toBe("new-thread");
        expect(moved.result.success).toBe(true);
        expect(ticket.threadChannelId).toBe("thread");
    });

    it("lets the author and bot owners modify a ticket, and nobody else", () => {
        const service = new LegacySupportTicketService();
        const ticket = createFakeSupportTicket();

        expect(service.canModify(ticket, "author")).toBe(true);
        expect(service.canModify(ticket, Config.botOwners[0])).toBe(true);
        expect(service.canModify(ticket, "stranger")).toBe(false);
    });
});
