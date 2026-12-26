import { SupportTicketPolicy } from "@services/tickets/SupportTicketPolicy";
import { createFakeSupportTicket } from "@test/fakes";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("SupportTicketPolicy", () => {
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    const now = new Date("2026-06-01T00:00:00Z");

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(now);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    function canReopen(age?: number) {
        return new SupportTicketPolicy().canReopen(
            createFakeSupportTicket({
                closedAt:
                    age === undefined
                        ? undefined
                        : new Date(now.getTime() - age),
            }),
        );
    }

    it("allows a ticket that was closed exactly seven days ago", () => {
        expect(canReopen(sevenDays)).toBe(true);
    });

    it("rejects a ticket that was closed longer than seven days ago", () => {
        expect(canReopen(sevenDays + 1)).toBe(false);
    });

    it("rejects a ticket without a close date", () => {
        expect(canReopen()).toBe(false);
    });
});
