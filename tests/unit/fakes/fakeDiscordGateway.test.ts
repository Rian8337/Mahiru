import { createFakeDiscordGateway } from "@test/fakes";
import { describe, expect, it, vi } from "vitest";

describe("createFakeDiscordGateway", () => {
    it("makes every method a mock", () => {
        const gateway = createFakeDiscordGateway();

        expect(vi.isMockFunction(gateway.getWebSocketPing)).toBe(true);
        expect(vi.isMockFunction(gateway.reportError)).toBe(true);
    });

    it("reports a ping of 0 and ignores reported errors", () => {
        const gateway = createFakeDiscordGateway();

        expect(gateway.getWebSocketPing()).toBe(0);
        expect(gateway.reportError(new Error("failed"))).toBeUndefined();
    });

    it("records calls", () => {
        const gateway = createFakeDiscordGateway();
        const error = new Error("failed");

        gateway.reportError(error);

        expect(gateway.reportError).toHaveBeenCalledExactlyOnceWith(error);
    });

    it("keeps its defaults after the mocks are reset", () => {
        const gateway = createFakeDiscordGateway();

        vi.resetAllMocks();

        expect(gateway.getWebSocketPing()).toBe(0);
    });

    it("allows the defaults to be overridden per call", () => {
        const gateway = createFakeDiscordGateway();

        gateway.getWebSocketPing.mockReturnValueOnce(42);

        expect(gateway.getWebSocketPing()).toBe(42);
        expect(gateway.getWebSocketPing()).toBe(0);
    });
});
