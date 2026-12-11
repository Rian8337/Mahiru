import type { Bot } from "@core/Bot";
import { vi, type Mock } from "vitest";
import { createStrictProxy } from "./createStrictProxy";

export interface FakeErrorLogClient {
    /**
     * The fake bot, typed as a `Bot`.
     */
    readonly client: Bot;

    /**
     * The `channels.fetch` of the client.
     */
    readonly fetchChannel: Mock<(id: string) => Promise<unknown>>;

    /**
     * The `send` of the channel that the client fetches.
     */
    readonly send: Mock<(options: unknown) => Promise<unknown>>;
}

/**
 * Creates a fake bot that only fetches one channel, with spies on the fetch and
 * on the channel's `send`. Both succeed by default, so tests make them reject.
 *
 * Reading anything else of the bot or the channel throws.
 *
 * @returns The fake bot and its spies.
 */
export function createFakeErrorLogClient(): FakeErrorLogClient {
    const send = vi.fn(async (_options: unknown): Promise<unknown> => ({}));
    const channel = createStrictProxy("Fake error log channel", { send });
    const fetchChannel = vi.fn(
        async (_id: string): Promise<unknown> => channel,
    );

    // The members are only those the error log utility reads, so the fake is
    // not a full `Bot`.
    const client = createStrictProxy("Fake bot", {
        channels: { fetch: fetchChannel },
    }) as unknown as Bot;

    return { client, fetchChannel, send };
}
