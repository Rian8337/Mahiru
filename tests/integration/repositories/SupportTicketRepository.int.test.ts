import { dependencyTokens } from "@dependencies/tokens";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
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

        await databases.instances.aliceDb
            .collection<DatabaseSupportTicket>("supportticket")
            .insertMany(tickets);

        const container = await createTestContainer({
            instances: databases.instances,
        });

        return {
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
});
