import { dependencyTokens } from "@dependencies/tokens";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import { createFakeSupportTicket } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { createTestDatabases } from "@test/setup/createTestDatabases";
import { describe, expect, it } from "vitest";

describe("SupportTicketRepository", () => {
    // The first run downloads the `mongod` binary, so starting can take long.
    const startTimeout = 600_000;

    async function createRepository(tickets: DatabaseSupportTicket[]) {
        const databases = await createTestDatabases({ mongo: true });
        const collection =
            databases.instances.aliceDb.collection<DatabaseSupportTicket>(
                "supportticket",
            );

        if (tickets.length > 0) {
            await collection.insertMany(tickets);
        }

        const container = await createTestContainer({
            instances: databases.instances,
        });

        return {
            collection,
            repository: container.resolve(
                dependencyTokens.supportTicketRepository,
            ),
            [Symbol.asyncDispose]: async () => {
                await container[Symbol.asyncDispose]();
                await databases[Symbol.asyncDispose]();
            },
        };
    }

    it(
        "finds a whole ticket by its thread channel",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket(),
            ]);

            await expect(
                harness.repository.findByThreadChannel("thread"),
            ).resolves.toMatchObject(createFakeSupportTicket());
            await expect(
                harness.repository.findByThreadChannel("other"),
            ).resolves.toBeNull();
        },
        startTimeout,
    );

    it(
        "finds a ticket by author and number",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({ authorId: "a", title: "A1" }),
                createFakeSupportTicket({ authorId: "b", title: "B1" }),
            ]);

            await expect(
                harness.repository.findByAuthor("b", 1),
            ).resolves.toMatchObject({ title: "B1" });
            await expect(
                harness.repository.findByAuthor("a", 2),
            ).resolves.toBeNull();
        },
        startTimeout,
    );

    it(
        "lists an author's tickets, newest first",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({ id: 1, createdAt: new Date(1) }),
                createFakeSupportTicket({ id: 2, createdAt: new Date(3) }),
                createFakeSupportTicket({ id: 3, createdAt: new Date(2) }),
                createFakeSupportTicket({ authorId: "other", id: 9 }),
            ]);

            const tickets = await harness.repository.listByAuthor("author");

            expect(tickets.map((ticket) => ticket.id)).toEqual([2, 3, 1]);
        },
        startTimeout,
    );

    it(
        "filters an author's tickets by status, including open",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({ id: 1 }),
                createFakeSupportTicket({
                    id: 2,
                    status: SupportTicketStatus.closed,
                }),
            ]);

            const open = await harness.repository.listByAuthor(
                "author",
                SupportTicketStatus.open,
            );
            const closed = await harness.repository.listByAuthor(
                "author",
                SupportTicketStatus.closed,
            );

            expect(open.map((ticket) => ticket.id)).toEqual([1]);
            expect(closed.map((ticket) => ticket.id)).toEqual([2]);
        },
        startTimeout,
    );

    it(
        "lists same-numbered tickets of different authors for an assignee",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({
                    authorId: "a",
                    assigneeIds: ["staff"],
                    createdAt: new Date(1),
                }),
                createFakeSupportTicket({
                    authorId: "b",
                    assigneeIds: ["staff"],
                    createdAt: new Date(2),
                }),
                createFakeSupportTicket({
                    authorId: "c",
                    assigneeIds: ["other"],
                }),
            ]);

            const tickets = await harness.repository.listByAssignee("staff");

            expect(tickets.map((ticket) => ticket.authorId)).toEqual([
                "b",
                "a",
            ]);
        },
        startTimeout,
    );

    it(
        "filters an assignee's tickets by author and status",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({
                    authorId: "a",
                    id: 1,
                    assigneeIds: ["staff"],
                }),
                createFakeSupportTicket({
                    authorId: "a",
                    id: 2,
                    assigneeIds: ["staff"],
                    status: SupportTicketStatus.closed,
                }),
                createFakeSupportTicket({
                    authorId: "b",
                    id: 3,
                    assigneeIds: ["staff"],
                }),
            ]);

            const tickets = await harness.repository.listByAssignee("staff", {
                authorId: "a",
                status: SupportTicketStatus.open,
            });

            expect(tickets.map((ticket) => ticket.id)).toEqual([1]);
        },
        startTimeout,
    );

    it(
        "ignores filters that are undefined or null",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({
                    authorId: "a",
                    assigneeIds: ["staff"],
                }),
                createFakeSupportTicket({
                    authorId: "b",
                    assigneeIds: ["staff"],
                    status: SupportTicketStatus.closed,
                }),
            ]);

            await expect(
                harness.repository.listByAssignee("staff", {
                    authorId: undefined,
                    status: undefined,
                }),
            ).resolves.toHaveLength(2);
            await expect(
                harness.repository.listByAssignee("staff", {
                    authorId: null,
                    status: null,
                }),
            ).resolves.toHaveLength(2);
            await expect(
                harness.repository.listByAuthor("a", null),
            ).resolves.toHaveLength(1);
        },
        startTimeout,
    );

    const closedAt = new Date("2026-01-03T03:04:05Z");

    const writes: {
        readonly name: string;
        readonly initial?: Partial<DatabaseSupportTicket>;
        readonly write: (
            repository: ISupportTicketRepository,
            key: DatabaseSupportTicket,
        ) => Promise<boolean>;
        readonly expected: Partial<DatabaseSupportTicket>;
    }[] = [
        {
            name: "markClosed",
            write: (repository, key) => repository.markClosed(key, closedAt),
            expected: { status: SupportTicketStatus.closed, closedAt },
        },
        {
            name: "markOpen",
            initial: { status: SupportTicketStatus.closed, closedAt },
            write: (repository, key) => repository.markOpen(key),
            expected: { status: SupportTicketStatus.open },
        },
        {
            name: "updateDetails",
            write: (repository, key) =>
                repository.updateDetails(key, "New", "Text"),
            expected: { title: "New", description: "Text" },
        },
        {
            name: "updateLocation",
            write: (repository, key) =>
                repository.updateLocation(key, {
                    guildChannelId: "forum",
                    threadChannelId: "newThread",
                    controlPanelMessageId: "newPanel",
                }),
            expected: {
                guildChannelId: "forum",
                threadChannelId: "newThread",
                controlPanelMessageId: "newPanel",
            },
        },
        {
            name: "addAssignee",
            write: (repository, key) => repository.addAssignee(key, "staff"),
            expected: { assigneeIds: ["staff"] },
        },
        {
            name: "removeAssignee",
            initial: { assigneeIds: ["staff", "other"] },
            write: (repository, key) => repository.removeAssignee(key, "staff"),
            expected: { assigneeIds: ["other"] },
        },
    ];

    it.each(writes)(
        "$name changes only the ticket of its author when another has the same number",
        async ({ initial, write, expected }) => {
            // The other author's ticket comes first, so that a filter on the
            // number alone finds it.
            const other = createFakeSupportTicket({
                ...initial,
                authorId: "other",
            });
            const ticket = createFakeSupportTicket(initial);

            await using harness = await createRepository([
                { ...other },
                { ...ticket },
            ]);
            const before = await harness.collection.findOne({
                authorId: "other",
            });

            await expect(write(harness.repository, ticket)).resolves.toBe(true);

            await expect(
                harness.collection.findOne({ authorId: "other" }),
            ).resolves.toEqual(before);
            await expect(
                harness.collection.findOne({ authorId: "author" }),
            ).resolves.toMatchObject(expected);
        },
        startTimeout,
    );

    it.each(writes)(
        "$name returns false for a ticket that does not exist",
        async ({ write }) => {
            await using harness = await createRepository([
                createFakeSupportTicket({ authorId: "other" }),
            ]);

            await expect(
                write(harness.repository, createFakeSupportTicket()),
            ).resolves.toBe(false);
        },
        startTimeout,
    );

    it(
        "leaves no close date on a reopened ticket",
        async () => {
            const ticket = createFakeSupportTicket({
                status: SupportTicketStatus.closed,
                closedAt,
            });

            await using harness = await createRepository([{ ...ticket }]);

            await harness.repository.markOpen(ticket);

            const stored = await harness.collection.findOne({});

            expect(stored).not.toHaveProperty("closedAt");
        },
        startTimeout,
    );

    it(
        "stores an assignee once, however often they are added",
        async () => {
            const ticket = createFakeSupportTicket();

            await using harness = await createRepository([{ ...ticket }]);

            await expect(
                harness.repository.addAssignee(ticket, "staff"),
            ).resolves.toBe(true);
            await expect(
                harness.repository.addAssignee(ticket, "staff"),
            ).resolves.toBe(true);
            await expect(harness.collection.findOne({})).resolves.toMatchObject(
                { assigneeIds: ["staff"] },
            );
        },
        startTimeout,
    );

    it(
        "numbers the next ticket by the author's ticket count",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicket({ id: 1 }),
                createFakeSupportTicket({ id: 2 }),
                createFakeSupportTicket({ authorId: "other", id: 9 }),
            ]);

            await expect(
                harness.repository.getNextTicketId("author"),
            ).resolves.toBe(3);
            await expect(
                harness.repository.getNextTicketId("new"),
            ).resolves.toBe(1);
        },
        startTimeout,
    );

    it(
        "inserts a ticket without changing the given one",
        async () => {
            await using harness = await createRepository([]);
            const ticket = createFakeSupportTicket();

            await expect(harness.repository.insertTicket(ticket)).resolves.toBe(
                true,
            );

            expect(ticket).toEqual(createFakeSupportTicket());
            await expect(
                harness.repository.findByAuthor("author", 1),
            ).resolves.toMatchObject(createFakeSupportTicket());
        },
        startTimeout,
    );
});
