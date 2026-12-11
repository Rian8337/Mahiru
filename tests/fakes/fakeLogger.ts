import type { ILogger } from "@services/logging/ILogger";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake logger whose methods are all mocks that do nothing.
 *
 * The defaults survive `mockReset`.
 *
 * @returns The fake logger.
 */
export function createFakeLogger(): Mocked<ILogger> {
    return {
        info: vi.fn(() => undefined),
        success: vi.fn(() => undefined),
        warn: vi.fn(() => undefined),
        error: vi.fn(() => undefined),
    };
}
