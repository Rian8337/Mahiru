import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { I18nService } from "@services/i18n/I18nService";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import { SupportTicketService } from "@services/tickets/SupportTicketService";
import type { OperationResult } from "@structures/core/OperationResult";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import {
    createFakeSupportTicket,
    createFakeSupportTicketPolicy,
    createFakeSupportTicketRepository,
    createFakeSupportTicketThreadGateway,
    createFakeTextChannel,
} from "@test/fakes";
import { buildTestConfig } from "@test/setup/testConfig";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("SupportTicketService", () => {
    const now = new Date("2026-06-01T00:00:00Z");

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(now);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    function createService() {
        const repository = createFakeSupportTicketRepository();
        const gateway = createFakeSupportTicketThreadGateway();
        const policy = createFakeSupportTicketPolicy();
        const config = buildTestConfig();

        Object.defineProperty(config, "botOwners", { value: ["owner"] });

        return {
            repository,
            gateway,
            policy,
            service: new SupportTicketService(
                repository,
                gateway,
                policy,
                new I18nService(),
                config,
            ),
        };
    }

    type Harness = ReturnType<typeof createService>;

    const closed = () =>
        createFakeSupportTicket({
            status: SupportTicketStatus.closed,
            closedAt: new Date(0),
        });

    // Everything that changes a ticket, its threads or its messages.
    function expectNothingChanged({ repository, gateway }: Harness) {
        for (const change of [
            repository.insertTicket,
            repository.markClosed,
            repository.markOpen,
            repository.updateDetails,
            repository.updateLocation,
            repository.addAssignee,
            repository.removeAssignee,
            gateway.publishTicket,
            gateway.updateMessages,
            gateway.closeThreads,
            gateway.reopenThreads,
            gateway.createMovedThread,
            gateway.retireThread,
        ]) {
            expect(change).not.toHaveBeenCalled();
        }
    }

    function expectFailure(result: OperationResult, reason: string) {
        expect(result.success).toBe(false);
        expect(result.reason).toBe(reason);
    }

    const operations = {
        assign: (
            service: ISupportTicketService,
            ticket: DatabaseSupportTicket,
        ) => service.assign(ticket, "staff"),
        unassign: (
            service: ISupportTicketService,
            ticket: DatabaseSupportTicket,
        ) => service.unassign(ticket, "staff"),
        edit: (service: ISupportTicketService, ticket: DatabaseSupportTicket) =>
            service.edit(ticket, "New", "Text", "en"),
        close: (
            service: ISupportTicketService,
            ticket: DatabaseSupportTicket,
        ) => service.close(ticket, "en"),
        reopen: (
            service: ISupportTicketService,
            ticket: DatabaseSupportTicket,
        ) => service.reopen(ticket, "en"),
        move: async (
            service: ISupportTicketService,
            ticket: DatabaseSupportTicket,
        ) =>
            (await service.move(ticket, createFakeTextChannel("target"), "en"))
                .result,
    };

    it.each(["assign", "unassign", "edit", "close", "move"] as const)(
        "does not %s a closed ticket",
        async (operation) => {
            const harness = createService();

            harness.gateway.hasUserThread.mockResolvedValue(false);

            expectFailure(
                await operations[operation](harness.service, closed()),
                "ticket is not open",
            );
            expectNothingChanged(harness);
        },
    );

    it("does not reopen an open ticket, even one that is too old", async () => {
        const harness = createService();

        harness.policy.canReopen.mockReturnValue(false);

        expectFailure(
            await harness.service.reopen(createFakeSupportTicket(), "en"),
            "ticket is already open",
        );
        expectNothingChanged(harness);
    });

    it("does not reopen a ticket that is too old, before looking for its threads", async () => {
        const harness = createService();

        harness.policy.canReopen.mockReturnValue(false);
        harness.gateway.hasUserThread.mockResolvedValue(false);

        expectFailure(
            await harness.service.reopen(closed(), "en"),
            "ticket is too old to reopen",
        );
        expect(harness.gateway.hasUserThread).not.toHaveBeenCalled();
        expectNothingChanged(harness);
    });

    it.each([
        { operation: "close", missing: "hasUserThread" },
        { operation: "close", missing: "hasStaffThread" },
        { operation: "reopen", missing: "hasUserThread" },
        { operation: "reopen", missing: "hasStaffThread" },
        { operation: "move", missing: "hasUserThread" },
    ] as const)(
        "does not $operation a ticket when $missing is false",
        async ({ operation, missing }) => {
            const harness = createService();

            harness.gateway[missing].mockResolvedValue(false);

            expectFailure(
                await operations[operation](
                    harness.service,
                    operation === "reopen"
                        ? closed()
                        : createFakeSupportTicket(),
                ),
                "could not get ticket embed header",
            );
            expectNothingChanged(harness);
        },
    );

    it("does not assign a user twice", async () => {
        const harness = createService();

        expectFailure(
            await harness.service.assign(
                createFakeSupportTicket({ assigneeIds: ["staff"] }),
                "staff",
            ),
            "already assigned to ticket",
        );
        expectNothingChanged(harness);
    });

    it("does not unassign a user who is not assigned", async () => {
        const harness = createService();

        expectFailure(
            await harness.service.unassign(createFakeSupportTicket(), "staff"),
            "not assigned to ticket",
        );
        expectNothingChanged(harness);
    });

    it.each([
        { operation: "assign", write: "addAssignee" },
        { operation: "unassign", write: "removeAssignee" },
        { operation: "edit", write: "updateDetails" },
        { operation: "close", write: "markClosed" },
        { operation: "reopen", write: "markOpen" },
    ] as const)(
        "fails to $operation a ticket that cannot be saved",
        async ({ operation, write }) => {
            const harness = createService();

            harness.repository[write].mockResolvedValue(false);

            const ticket = {
                assign: createFakeSupportTicket(),
                unassign: createFakeSupportTicket({ assigneeIds: ["staff"] }),
                edit: createFakeSupportTicket(),
                close: createFakeSupportTicket(),
                reopen: closed(),
            }[operation];

            expectFailure(
                await operations[operation](harness.service, ticket),
                "could not save the ticket",
            );
            expect(harness.gateway.updateMessages).not.toHaveBeenCalled();
            expect(harness.gateway.closeThreads).not.toHaveBeenCalled();
            expect(harness.gateway.reopenThreads).not.toHaveBeenCalled();
        },
    );

    describe("create", () => {
        const ticket = {
            id: 4,
            authorId: "author",
            assigneeIds: ["staff"],
            guildChannelId: "channel",
            threadChannelId: "newThread",
            controlPanelMessageId: "newPanel",
            trackingMessageId: "newTracking",
            title: "Title",
            description: "Text",
            createdAt: now,
            status: SupportTicketStatus.open,
            presetId: 1,
        };

        function create({ service }: Harness) {
            return service.create("author", "Title", "Text", "kr", {
                assigneeIds: ["staff"],
                presetId: 1,
            });
        }

        it("opens the thread, saves the ticket, then publishes it", async () => {
            const harness = createService();
            const { repository, gateway } = harness;

            repository.getNextTicketId.mockResolvedValue(4);

            const result = await create(harness);

            expect(result.success).toBe(true);
            expect(gateway.openThread).toHaveBeenCalledExactlyOnceWith(
                "author",
                4,
                "kr",
            );
            expect(repository.insertTicket).toHaveBeenCalledExactlyOnceWith(
                ticket,
            );
            expect(gateway.publishTicket).toHaveBeenCalledExactlyOnceWith(
                ticket,
                "kr",
            );
            expect(repository.insertTicket).toHaveBeenCalledBefore(
                gateway.publishTicket,
            );
            expect(gateway.discardMessages).not.toHaveBeenCalled();
        });

        it("creates without assignees or a preset by default", async () => {
            const harness = createService();

            await harness.service.create("author", "Title", "Text", "en");

            const [[saved]] = harness.repository.insertTicket.mock.calls;

            expect(saved.assigneeIds).toEqual([]);
            expect(saved).not.toHaveProperty("presetId");
        });

        it("fails without ticket channels", async () => {
            const harness = createService();

            harness.gateway.openThread.mockResolvedValue(null);

            expectFailure(await create(harness), "Invalid channel");
            expectNothingChanged(harness);
        });

        const messages = {
            guildChannelId: "channel",
            threadChannelId: "newThread",
            controlPanelMessageId: "newPanel",
            trackingMessageId: "newTracking",
        };

        it("discards the messages of a ticket that cannot be saved", async () => {
            const harness = createService();

            harness.repository.insertTicket.mockResolvedValue(false);

            expectFailure(await create(harness), "could not save the ticket");
            expect(
                harness.gateway.discardMessages,
            ).toHaveBeenCalledExactlyOnceWith(messages);
            expect(harness.gateway.publishTicket).not.toHaveBeenCalled();
        });

        it("discards the messages and passes on a database error", async () => {
            const harness = createService();

            harness.repository.insertTicket.mockRejectedValue(
                new Error("database down"),
            );

            await expect(create(harness)).rejects.toThrow("database down");
            expect(
                harness.gateway.discardMessages,
            ).toHaveBeenCalledExactlyOnceWith(messages);
            expect(harness.gateway.publishTicket).not.toHaveBeenCalled();
        });
    });

    describe("move", () => {
        const location = {
            guildChannelId: "target",
            threadChannelId: "movedThread",
            controlPanelMessageId: "movedPanel",
        };

        function move(
            { service }: Harness,
            ticket = createFakeSupportTicket(),
        ) {
            return service.move(ticket, createFakeTextChannel("target"), "kr");
        }

        it("creates the thread, saves it, retires the old one and updates the messages", async () => {
            const harness = createService();
            const { repository, gateway } = harness;
            const ticket = createFakeSupportTicket();

            const moved = await move(harness, ticket);

            expect(moved.result.success).toBe(true);
            expect(moved.threadChannelId).toBe("movedThread");
            expect(repository.updateLocation).toHaveBeenCalledExactlyOnceWith(
                ticket,
                location,
            );
            expect(gateway.retireThread).toHaveBeenCalledExactlyOnceWith(
                ticket,
                "movedThread",
                "kr",
            );
            expect(gateway.updateMessages).toHaveBeenCalledExactlyOnceWith(
                { ...ticket, ...location },
                "kr",
            );
            expect(gateway.createMovedThread).toHaveBeenCalledBefore(
                repository.updateLocation,
            );
            expect(repository.updateLocation).toHaveBeenCalledBefore(
                gateway.retireThread,
            );
            expect(gateway.retireThread).toHaveBeenCalledBefore(
                gateway.updateMessages,
            );
            expect(ticket).toEqual(createFakeSupportTicket());
        });

        it("fails when the thread cannot be created", async () => {
            const harness = createService();

            harness.gateway.createMovedThread.mockResolvedValue(null);

            const moved = await move(harness);

            expectFailure(
                moved.result,
                "could not create a thread in the designated channel",
            );
            expect(moved.threadChannelId).toBe("thread");
            expect(harness.repository.updateLocation).not.toHaveBeenCalled();
            expect(harness.gateway.retireThread).not.toHaveBeenCalled();
        });

        it("discards the new thread when the location cannot be saved", async () => {
            const harness = createService();

            harness.repository.updateLocation.mockResolvedValue(false);

            const moved = await move(harness);

            expectFailure(moved.result, "could not save the ticket");
            expect(moved.threadChannelId).toBe("thread");
            expect(
                harness.gateway.discardMovedThread,
            ).toHaveBeenCalledExactlyOnceWith(location);
            expect(harness.gateway.retireThread).not.toHaveBeenCalled();
            expect(harness.gateway.updateMessages).not.toHaveBeenCalled();
        });

        it("discards the new thread and passes on a database error", async () => {
            const harness = createService();

            harness.repository.updateLocation.mockRejectedValue(
                new Error("database down"),
            );

            await expect(move(harness)).rejects.toThrow("database down");
            expect(
                harness.gateway.discardMovedThread,
            ).toHaveBeenCalledExactlyOnceWith(location);
            expect(harness.gateway.retireThread).not.toHaveBeenCalled();
        });

        it("returns the new thread when only the message update fails", async () => {
            const harness = createService();

            harness.gateway.updateMessages.mockResolvedValue(false);

            const moved = await move(harness);

            expectFailure(moved.result, "could not get ticket embed header");
            expect(moved.threadChannelId).toBe("movedThread");
        });
    });

    describe("close", () => {
        it("saves, updates the messages, then closes the threads", async () => {
            const harness = createService();
            const { repository, gateway } = harness;
            const ticket = createFakeSupportTicket();

            const result = await harness.service.close(ticket, "kr");

            expect(result.success).toBe(true);
            expect(repository.markClosed).toHaveBeenCalledExactlyOnceWith(
                ticket,
                now,
            );
            expect(gateway.updateMessages).toHaveBeenCalledExactlyOnceWith(
                {
                    ...ticket,
                    status: SupportTicketStatus.closed,
                    closedAt: now,
                },
                "kr",
            );
            expect(repository.markClosed).toHaveBeenCalledBefore(
                gateway.updateMessages,
            );
            expect(gateway.updateMessages).toHaveBeenCalledBefore(
                gateway.closeThreads,
            );
            expect(ticket).toEqual(createFakeSupportTicket());
        });

        it("still closes the threads when a message is missing", async () => {
            const harness = createService();

            harness.gateway.updateMessages.mockResolvedValue(false);

            const result = await harness.service.close(
                createFakeSupportTicket(),
                "en",
            );

            expect(result.success).toBe(true);
            expect(harness.gateway.closeThreads).toHaveBeenCalledOnce();
        });
    });

    describe("reopen", () => {
        it("saves, reopens the threads, then updates the messages", async () => {
            const harness = createService();
            const { repository, gateway } = harness;
            const ticket = closed();

            const result = await harness.service.reopen(ticket, "kr");

            expect(result.success).toBe(true);
            expect(repository.markOpen).toHaveBeenCalledExactlyOnceWith(ticket);
            expect(gateway.updateMessages).toHaveBeenCalledExactlyOnceWith(
                createFakeSupportTicket(),
                "kr",
            );
            expect(repository.markOpen).toHaveBeenCalledBefore(
                gateway.reopenThreads,
            );
            expect(gateway.reopenThreads).toHaveBeenCalledBefore(
                gateway.updateMessages,
            );
            expect(ticket).toEqual(closed());
        });

        it("succeeds when a message is missing", async () => {
            const harness = createService();

            harness.gateway.updateMessages.mockResolvedValue(false);

            const result = await harness.service.reopen(closed(), "en");

            expect(result.success).toBe(true);
        });
    });

    describe("edit", () => {
        it("saves the details, then updates the messages with them", async () => {
            const harness = createService();
            const ticket = createFakeSupportTicket();

            const result = await harness.service.edit(
                ticket,
                "New",
                "Text",
                "kr",
            );

            expect(result.success).toBe(true);
            expect(
                harness.repository.updateDetails,
            ).toHaveBeenCalledExactlyOnceWith(ticket, "New", "Text");
            expect(
                harness.gateway.updateMessages,
            ).toHaveBeenCalledExactlyOnceWith(
                { ...ticket, title: "New", description: "Text" },
                "kr",
            );
            expect(ticket).toEqual(createFakeSupportTicket());
        });
    });

    describe.each([
        {
            operation: "assign",
            write: "addAssignee",
            before: ["other"],
            after: ["other", "staff"],
        },
        {
            operation: "unassign",
            write: "removeAssignee",
            before: ["other", "staff"],
            after: ["other"],
        },
    ] as const)("$operation", ({ operation, write, before, after }) => {
        it("saves, then updates the messages in English without changing the given ticket", async () => {
            const harness = createService();
            const ticket = createFakeSupportTicket({
                assigneeIds: [...before],
            });

            const result = await operations[operation](harness.service, ticket);

            expect(result.success).toBe(true);
            expect(harness.repository[write]).toHaveBeenCalledExactlyOnceWith(
                ticket,
                "staff",
            );
            expect(
                harness.gateway.updateMessages,
            ).toHaveBeenCalledExactlyOnceWith(
                { ...ticket, assigneeIds: after },
                "en",
            );
            expect(ticket.assigneeIds).toEqual(before);
        });

        it("fails when a message is missing", async () => {
            const harness = createService();

            harness.gateway.updateMessages.mockResolvedValue(false);

            expectFailure(
                await operations[operation](
                    harness.service,
                    createFakeSupportTicket({ assigneeIds: [...before] }),
                ),
                "could not get ticket embed header",
            );
        });
    });

    it("lets the author and bot owners modify a ticket, and nobody else", () => {
        const { service } = createService();
        const ticket = createFakeSupportTicket();

        expect(service.canModify(ticket, "author")).toBe(true);
        expect(service.canModify(ticket, "owner")).toBe(true);
        expect(service.canModify(ticket, "stranger")).toBe(false);
    });

    describe("resolveTicket", () => {
        it("finds by author and number when both are given", async () => {
            const { service, repository } = createService();
            const ticket = createFakeSupportTicket({ authorId: "a", id: 3 });

            repository.findByAuthor.mockResolvedValue(ticket);

            await expect(
                service.resolveTicket({
                    channelId: "current",
                    authorId: "a",
                    ticketId: 3,
                }),
            ).resolves.toBe(ticket);
            expect(repository.findByAuthor).toHaveBeenCalledExactlyOnceWith(
                "a",
                3,
            );
            expect(repository.findByThreadChannel).not.toHaveBeenCalled();
        });

        it.each([
            { name: "neither is given", reference: {} },
            { name: "only the author is given", reference: { authorId: "a" } },
            { name: "only the number is given", reference: { ticketId: 3 } },
            {
                name: "the author is null",
                reference: { authorId: null, ticketId: 3 },
            },
            {
                name: "the number is null",
                reference: { authorId: "a", ticketId: null },
            },
        ])("finds by the channel when $name", async ({ reference }) => {
            const { service, repository } = createService();
            const ticket = createFakeSupportTicket();

            repository.findByThreadChannel.mockResolvedValue(ticket);

            await expect(
                service.resolveTicket({ channelId: "current", ...reference }),
            ).resolves.toBe(ticket);
            expect(
                repository.findByThreadChannel,
            ).toHaveBeenCalledExactlyOnceWith("current");
            expect(repository.findByAuthor).not.toHaveBeenCalled();
        });

        it("resolves null when there is no ticket", async () => {
            const { service, repository } = createService();

            repository.findByThreadChannel.mockResolvedValue(null);

            await expect(
                service.resolveTicket({ channelId: "current" }),
            ).resolves.toBeNull();
        });
    });
});
