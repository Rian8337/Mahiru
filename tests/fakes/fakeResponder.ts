import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { Message } from "discord.js";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake interaction responder whose methods are all mocks.
 *
 * The replies resolve to an empty stub message and the other methods resolve
 * to nothing. The defaults survive `mockReset`.
 *
 * @returns The fake responder.
 */
export function createFakeResponder(): Mocked<IInteractionResponder> {
    return {
        deferReply: vi.fn(async () => undefined),
        deferUpdate: vi.fn(async () => undefined),
        reply: vi.fn(async () => ({}) as Message),
        update: vi.fn(async () => ({}) as Message),
        showModal: vi.fn(async () => undefined),
    };
}
