import { DiscordGateway } from "@discord/DiscordGateway";
import { describe, expect, it, vi } from "vitest";

describe("DiscordGateway", () => {
    it("returns the absolute websocket ping", () => {
        const gateway = new DiscordGateway({
            ws: { ping: -5 },
            emit: vi.fn(),
        });

        expect(gateway.getWebSocketPing()).toBe(5);
    });

    it("reports Error values as they are", () => {
        const emit = vi.fn();
        const gateway = new DiscordGateway({ ws: { ping: 0 }, emit });
        const error = new Error("failed");

        gateway.reportError(error);

        expect(emit).toHaveBeenCalledExactlyOnceWith("error", error);
    });

    it("reports non-Error values as Error", () => {
        const emit = vi.fn();
        const gateway = new DiscordGateway({ ws: { ping: 0 }, emit });

        gateway.reportError("failed");

        expect(emit).toHaveBeenCalledExactlyOnceWith(
            "error",
            new Error("failed"),
        );
        expect(emit.mock.calls[0][1]).toBeInstanceOf(Error);
    });
});
