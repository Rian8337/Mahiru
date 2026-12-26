import { Constants } from "@core/Constants";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type {
    ActionRowBuilder,
    ButtonBuilder,
    ChannelType,
    EmbedBuilder,
    ForumChannel,
    Snowflake,
    TextChannel,
} from "discord.js";
import { vi, type Mock } from "vitest";
import { createFakeForumChannel, createFakeTextChannel } from "./fakeChannel";
import { createFakeSupportTicket } from "./fakeSupportTicket";

/**
 * The parts of a message that the bot sends to ticket threads.
 */
export interface FakeTicketPayload {
    readonly content?: string;
    readonly embeds?: readonly EmbedBuilder[];
    readonly components?: readonly ActionRowBuilder<ButtonBuilder>[];
}

export interface FakeThreadCreateOptions {
    readonly name: string;
    readonly type?: ChannelType;
    readonly invitable?: boolean;
    readonly reason?: string;
    readonly message?: FakeTicketPayload;
}

export interface FakeTicketThreadsFailures {
    /**
     * Makes every message that is sent to a thread fail.
     */
    send: boolean;

    /**
     * Makes adding a member to a thread fail, as it does for a user who has
     * left the server.
     */
    addMember: boolean;
}

interface FakeWorld {
    // What happened to the threads and messages, in order.
    readonly log: string[];
    readonly failures: FakeTicketThreadsFailures;
    nextId: number;
}

function archivedError(): Error {
    return new Error("Thread is archived");
}

export interface FakeTicketMessage {
    readonly id: Snowflake;
    readonly payload: FakeTicketPayload;
    readonly edits: FakeTicketPayload[];
    pinned: boolean;
    deleted: boolean;
    readonly edit: Mock<(payload: FakeTicketPayload) => Promise<void>>;
    readonly pin: Mock<() => Promise<void>>;
    readonly delete: Mock<() => Promise<void>>;
    readonly startThread: Mock<
        (options: {
            readonly name: string;
            readonly reason?: string;
        }) => Promise<void>
    >;
}

export interface FakeThreadState {
    readonly name?: string;
    readonly locked?: boolean;
    readonly archived?: boolean;
}

export interface FakeTicketThread {
    readonly id: Snowflake;
    readonly name: string;
    locked: boolean;

    /**
     * Whether the bot sees the thread as archived. Setting it changes the
     * thread on Discord too.
     */
    archived: boolean;
    deleted: boolean;
    readonly memberIds: Snowflake[];

    /**
     * The messages that the bot sent to the thread.
     */
    readonly sent: FakeTicketMessage[];
    toString(): string;

    /**
     * Archives the thread on Discord without the bot noticing, so that
     * `archived` is outdated until the thread is fetched with `force`.
     */
    archiveUnnoticed(): void;

    /**
     * Makes the bot see the state of the thread on Discord.
     */
    refresh(): void;

    /**
     * Whether the thread is archived on Discord.
     */
    isArchivedOnDiscord(): boolean;

    /**
     * Adds a message that is already in the thread.
     */
    addMessage(id: Snowflake, payload?: FakeTicketPayload): FakeTicketMessage;
    readonly messages: {
        readonly fetch: Mock<(id: Snowflake) => Promise<FakeTicketMessage>>;
    };
    readonly send: Mock<
        (payload: FakeTicketPayload) => Promise<FakeTicketMessage>
    >;
    readonly members: {
        readonly add: Mock<(userId: Snowflake) => Promise<void>>;
    };
    readonly setLocked: Mock<
        (value: boolean, reason?: string) => Promise<void>
    >;
    readonly setArchived: Mock<
        (value: boolean, reason?: string) => Promise<void>
    >;
    readonly delete: Mock<(reason?: string) => Promise<void>>;
}

export interface FakeTicketChannel<
    T extends TextChannel | ForumChannel = TextChannel | ForumChannel,
> {
    readonly channel: T;
    readonly threads: Map<Snowflake, FakeTicketThread>;

    /**
     * The threads that the bot created in the channel.
     */
    readonly created: {
        readonly options: FakeThreadCreateOptions;
        readonly thread: FakeTicketThread;
    }[];

    /**
     * The messages that the bot sent to the channel.
     */
    readonly sent: FakeTicketMessage[];
    addThread(id: Snowflake, state?: FakeThreadState): FakeTicketThread;
    addMessage(id: Snowflake, payload?: FakeTicketPayload): FakeTicketMessage;
    readonly createThread: Mock<
        (options: FakeThreadCreateOptions) => Promise<FakeTicketThread>
    >;
}

function createMessage(
    world: FakeWorld,
    id: Snowflake,
    payload: FakeTicketPayload,
    channel: FakeTicketChannel | null,
    thread: FakeTicketThread | null,
): FakeTicketMessage {
    // Like Discord, a message in an archived thread cannot be changed.
    const assertWritable = () => {
        if (thread?.isArchivedOnDiscord()) {
            throw archivedError();
        }
    };

    const message: FakeTicketMessage = {
        id,
        payload,
        edits: [],
        pinned: false,
        deleted: false,
        edit: vi.fn(async (edit: FakeTicketPayload) => {
            assertWritable();
            message.edits.push(edit);
            world.log.push(`${id} edit`);
        }),
        pin: vi.fn(async () => {
            assertWritable();
            message.pinned = true;
            world.log.push(`${id} pin`);
        }),
        delete: vi.fn(async () => {
            message.deleted = true;
            world.log.push(`${id} delete`);
        }),
        startThread: vi.fn(async (options) => {
            world.log.push(`${id} startThread "${options.name}"`);
            channel?.addThread(id, { name: options.name });
        }),
    };

    return message;
}

function createThread(
    world: FakeWorld,
    id: Snowflake,
    { name = id, locked = false, archived = false }: FakeThreadState,
): FakeTicketThread {
    const messageCache = new Map<Snowflake, FakeTicketMessage>();
    let archivedInCache = archived;
    let archivedOnDiscord = archived;

    const thread: FakeTicketThread = {
        id,
        name,
        locked,
        get archived() {
            return archivedInCache;
        },
        set archived(value) {
            archivedInCache = value;
            archivedOnDiscord = value;
        },
        deleted: false,
        memberIds: [],
        sent: [],
        toString: () => `<#${id}>`,
        archiveUnnoticed() {
            archivedOnDiscord = true;
        },
        refresh() {
            archivedInCache = archivedOnDiscord;
        },
        isArchivedOnDiscord: () => archivedOnDiscord,
        addMessage(messageId, payload = {}) {
            const message = createMessage(
                world,
                messageId,
                payload,
                null,
                thread,
            );

            messageCache.set(messageId, message);

            return message;
        },
        messages: {
            fetch: vi.fn(async (messageId: Snowflake) => {
                const message = messageCache.get(messageId);

                if (!message) {
                    throw new Error("Unknown message");
                }

                return message;
            }),
        },
        // Sending a message unarchives a thread.
        send: vi.fn(async (payload: FakeTicketPayload) => {
            if (world.failures.send) {
                throw new Error("Missing access");
            }

            thread.archived = false;

            const message = thread.addMessage(
                `message-${(world.nextId++).toString()}`,
                payload,
            );

            thread.sent.push(message);
            world.log.push(`${id} send`);

            return message;
        }),
        members: {
            add: vi.fn(async (userId: Snowflake) => {
                if (archivedOnDiscord) {
                    throw archivedError();
                }

                if (world.failures.addMember) {
                    throw new Error("Unknown member");
                }

                thread.memberIds.push(userId);
                world.log.push(`${id} addMember ${userId}`);
            }),
        },
        setLocked: vi.fn(async (value: boolean, reason?: string) => {
            if (archivedOnDiscord) {
                throw archivedError();
            }

            thread.locked = value;
            world.log.push(
                `${id} setLocked ${String(value)} (${reason ?? ""})`,
            );
        }),
        setArchived: vi.fn(async (value: boolean, reason?: string) => {
            thread.archived = value;
            world.log.push(
                `${id} setArchived ${String(value)} (${reason ?? ""})`,
            );
        }),
        delete: vi.fn(async (reason?: string) => {
            thread.deleted = true;
            world.log.push(`${id} delete (${reason ?? ""})`);
        }),
    };

    return thread;
}

function createChannel<T extends TextChannel | ForumChannel>(
    world: FakeWorld,
    channel: T,
): FakeTicketChannel<T> {
    const threads = new Map<Snowflake, FakeTicketThread>();
    const messages = new Map<Snowflake, FakeTicketMessage>();

    const fake: FakeTicketChannel<T> = {
        channel,
        threads,
        created: [],
        sent: [],
        addThread(id, state = {}) {
            const thread = createThread(world, id, state);

            threads.set(id, thread);

            return thread;
        },
        addMessage(id, payload = {}) {
            const message = createMessage(world, id, payload, fake, null);

            messages.set(id, message);

            return message;
        },
        createThread: vi.fn(async (options: FakeThreadCreateOptions) => {
            const thread = fake.addThread(
                `thread-${(world.nextId++).toString()}`,
                { name: options.name },
            );

            // The starter message of a forum thread has the ID of the thread.
            if (options.message) {
                thread.addMessage(thread.id, options.message);
            }

            fake.created.push({ options, thread });

            return thread;
        }),
    };

    Object.defineProperties(channel, {
        threads: {
            value: {
                create: fake.createThread,
                fetch: async (
                    id: Snowflake,
                    options?: { readonly force?: boolean },
                ) => {
                    const thread = threads.get(id);

                    if (!thread) {
                        throw new Error("Unknown channel");
                    }

                    // Without `force`, discord.js returns the cached thread.
                    if (options?.force) {
                        thread.refresh();
                    }

                    return thread;
                },
            },
        },
        messages: {
            value: {
                fetch: async (id: Snowflake) => {
                    const message = messages.get(id);

                    if (!message) {
                        throw new Error("Unknown message");
                    }

                    return message;
                },
            },
        },
        send: {
            value: async (payload: FakeTicketPayload) => {
                const message = fake.addMessage(
                    `message-${(world.nextId++).toString()}`,
                    payload,
                );

                fake.sent.push(message);

                return message;
            },
        },
    });

    return fake;
}

/**
 * Creates the channels that support tickets live in, with a client that reaches
 * them. Their threads and messages record what happens to them and, like
 * Discord, reject edits and locks while a thread is archived.
 *
 * The user and staff ticket channels exist, as do a text channel
 * `"text-target"` and a forum channel `"forum-target"` to move tickets to.
 *
 * @returns The fake world of ticket threads.
 */
export function createFakeTicketThreads() {
    const world: FakeWorld = {
        log: [],
        failures: { send: false, addMember: false },
        nextId: 1,
    };

    const userChannel = createChannel(
        world,
        createFakeTextChannel(Constants.supportTicketUserChannel),
    );
    const staffChannel = createChannel(
        world,
        createFakeTextChannel(Constants.supportTicketStaffChannel),
    );
    const textTarget = createChannel(
        world,
        createFakeTextChannel("text-target"),
    );
    const forumTarget = createChannel(
        world,
        createFakeForumChannel("forum-target"),
    );

    const channels = new Map<Snowflake, TextChannel | ForumChannel>(
        [userChannel, staffChannel, textTarget, forumTarget].map((fake) => [
            fake.channel.id,
            fake.channel,
        ]),
    );

    const guild = {
        channels: {
            fetch: async (id: Snowflake) => {
                const channel = channels.get(id);

                if (!channel) {
                    throw new Error("Unknown channel");
                }

                return channel;
            },
        },
    };

    return {
        client: { guilds: { fetch: async (_id: Snowflake) => guild } },
        channels,
        userChannel,
        staffChannel,
        textTarget,
        forumTarget,
        log: world.log,
        failures: world.failures,

        /**
         * Adds the threads and messages of an open ticket in the user channel.
         */
        addTicket(overrides: Partial<DatabaseSupportTicket> = {}) {
            const ticket = createFakeSupportTicket({
                guildChannelId: Constants.supportTicketUserChannel,
                ...overrides,
            });
            const userThread = userChannel.addThread(ticket.threadChannelId);

            return {
                ticket,
                userThread,
                panel: userThread.addMessage(ticket.controlPanelMessageId),
                tracking: staffChannel.addMessage(ticket.trackingMessageId),
                staffThread: staffChannel.addThread(ticket.trackingMessageId),
            };
        },
    };
}
