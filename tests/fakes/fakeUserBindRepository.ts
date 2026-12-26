import type { IUserBindRepository } from "@repositories/IUserBindRepository";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake user bind repository whose methods are all mocks.
 *
 * By default no UID is bound. The defaults survive `mockReset`.
 *
 * @returns The fake repository.
 */
export function createFakeUserBindRepository(): Mocked<IUserBindRepository> {
    return {
        findDiscordIdByUid: vi.fn(async () => null),
    };
}
