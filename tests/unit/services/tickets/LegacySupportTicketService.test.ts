import { SupportTicket } from "@database/utils/aliceDb/SupportTicket";
import { LegacySupportTicketService } from "@services/tickets/LegacySupportTicketService";
import { createFakeSuccessResult, createFakeSupportTicket } from "@test/fakes";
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
});
