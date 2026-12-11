import type { Message, Snowflake, User } from "discord.js";
import { createFakeUser } from "./fakeUser";

export interface FakeMessageOptions {
    readonly id?: Snowflake;
    readonly content?: string;
    readonly author?: User;
    readonly embeds?: readonly {
        readonly url?: string;
        readonly author?: { readonly url?: string };
    }[];
}

/**
 * Creates a fake message with the members handlers commonly read.
 *
 * @param options Overrides for the defaults.
 * @returns The fake message, typed as a discord.js `Message`.
 */
export function createFakeMessage({
    id = "message",
    content = "",
    author = createFakeUser(),
    embeds = [],
}: FakeMessageOptions = {}): Message {
    const members = { id, content, author, embeds: [...embeds] };

    // The members are only those handlers read, so the fake is not a full `Message`.
    return members as unknown as Message;
}
