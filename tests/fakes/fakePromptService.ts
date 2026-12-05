import type { IPromptService } from "@discord/IPromptService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake prompt service whose methods are all mocks.
 *
 * `askForConfirmation` resolves to `true`, as if the user confirmed. The
 * default survives `mockReset`.
 *
 * @returns The fake prompt service.
 */
export function createFakePromptService(): Mocked<IPromptService> {
    return {
        askForConfirmation: vi.fn(async () => true),
    };
}
