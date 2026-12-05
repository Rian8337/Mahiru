import type { IDiscordGateway } from "@discord/IDiscordGateway";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake Discord gateway whose methods are all mocks.
 *
 * `getWebSocketPing` returns 0 and `reportError` does nothing. The defaults
 * survive `mockReset`.
 *
 * @returns The fake gateway.
 */
export function createFakeDiscordGateway(): Mocked<IDiscordGateway> {
    return {
        getWebSocketPing: vi.fn(() => 0),
        reportError: vi.fn(() => undefined),
    };
}
