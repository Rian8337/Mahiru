import type { IDroidAccountLookupService } from "@services/droid/IDroidAccountLookupService";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake osu!droid account lookup service whose methods are all mocks.
 *
 * By default no account is found. The defaults survive `mockReset`.
 *
 * @returns The fake service.
 */
export function createFakeDroidAccountLookupService(): Mocked<IDroidAccountLookupService> {
    return {
        findByUsername: vi.fn(async () => null),
    };
}
