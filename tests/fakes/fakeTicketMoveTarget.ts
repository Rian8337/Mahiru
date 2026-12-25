import type { Bot } from "@core/Bot";
import { ForumChannel, type Snowflake } from "discord.js";
import { createFakeForumChannel } from "./fakeChannel";

export interface FakeTicketMoveTarget {
    /**
     * A bot whose main server has the channel `"channel"`, which holds the
     * thread that a ticket is moved out of.
     */
    readonly bot: Bot;

    /**
     * The forum channel `"forum"`, whose next thread is `"newThread"`.
     */
    readonly forum: ForumChannel;
}

function createFakeTicketThread(id: Snowflake) {
    return {
        id,
        toString: () => `<#${id}>`,
        send: () => Promise.resolve(),
        setLocked: () => Promise.resolve(),
        setArchived: () => Promise.resolve(),
        messages: {
            fetch: () => Promise.resolve({ edit: () => Promise.resolve() }),
        },
    };
}

/**
 * Creates what the legacy `SupportTicket` needs from Discord to move a ticket
 * into a forum channel.
 *
 * The staff channel does not exist, so the tracking message is not updated.
 *
 * @returns The bot and the forum channel to move the ticket to.
 */
export function createFakeTicketMoveTarget(): FakeTicketMoveTarget {
    const threads = {
        create: () => Promise.resolve(createFakeTicketThread("newThread")),
        fetch: (id: Snowflake) => Promise.resolve(createFakeTicketThread(id)),
    };

    const createForum = (id: Snowflake): ForumChannel =>
        Object.defineProperty(createFakeForumChannel(id), "threads", {
            value: threads,
        });

    const forum = createForum("forum");
    const channels = new Map([
        ["channel", createForum("channel")],
        ["forum", forum],
    ]);

    const guild = {
        channels: {
            fetch: (id: Snowflake) => Promise.resolve(channels.get(id) ?? null),
        },
    };

    return {
        bot: {
            guilds: { fetch: () => Promise.resolve(guild) },
        } as unknown as Bot,
        forum,
    };
}
