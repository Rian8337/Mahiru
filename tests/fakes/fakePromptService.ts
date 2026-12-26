import type { IPromptService } from "@discord/IPromptService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake prompt service whose methods are all mocks.
 *
 * `askForConfirmation` resolves to `true`, as if the user confirmed, and
 * `askForChannel` and `askForString` resolve to `null`, as if nobody
 * answered. `showPages`
 * resolves without rendering a page. The defaults survive `mockReset`.
 *
 * @returns The fake prompt service.
 */
export function createFakePromptService(): Mocked<IPromptService> {
    return {
        askForConfirmation: vi.fn(async () => true),
        askForChannel: vi.fn(async () => null),
        askForString: vi.fn(async () => null),
        showPages: vi.fn(async () => undefined),
    };
}
