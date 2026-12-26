import type { Bot } from "@core/Bot";
import { Constants } from "@core/Constants";
import { MessageFormatter } from "@discord/MessageFormatter";
import {
    SupportTicketThreadGateway,
    type GatewayClient,
} from "@discord/tickets/SupportTicketThreadGateway";
import { I18nService } from "@services/i18n/I18nService";
import {
    createFakeLogger,
    createFakeSupportTicketPresenter,
    createFakeTicketThreads,
} from "@test/fakes";
import { testConfig } from "@test/setup/testConfig";
import { ChannelType } from "discord.js";
import { describe, expect, expectTypeOf, it } from "vitest";

describe("SupportTicketThreadGateway", () => {
    function createGateway() {
        const threads = createFakeTicketThreads();
        const presenter = createFakeSupportTicketPresenter();
        const formatter = new MessageFormatter(testConfig);
        const logger = createFakeLogger();

        return {
            ...threads,
            presenter,
            formatter,
            logger,
            gateway: new SupportTicketThreadGateway(
                threads.client,
                presenter,
                formatter,
                new I18nService(),
                logger,
            ),
        };
    }

    const notice =
        "You may control your ticket from this message or slash commands.";

    // Checked by `pnpm type-check`. This does nothing when the tests run.
    it("accepts the real client", () => {
        expectTypeOf<Bot>().toExtend<GatewayClient>();
    });

    describe("openThread", () => {
        it("creates a private thread and a waiting message in both channels", async () => {
            const { gateway, userChannel, staffChannel } = createGateway();

            const messages = await gateway.openThread("author", 3, "en");

            const [{ options, thread }] = userChannel.created;

            expect(options).toEqual({
                name: "Ticket #3 (author)",
                invitable: false,
                type: ChannelType.PrivateThread,
                reason: "New ticket opened",
            });
            expect(thread.sent[0].payload).toEqual({
                content: "Please wait...",
            });
            expect(staffChannel.sent[0].payload).toEqual({
                content: "Please wait...",
            });
            expect(messages).toEqual({
                guildChannelId: Constants.supportTicketUserChannel,
                threadChannelId: thread.id,
                controlPanelMessageId: thread.sent[0].id,
                trackingMessageId: staffChannel.sent[0].id,
            });
        });

        it.each([
            Constants.supportTicketUserChannel,
            Constants.supportTicketStaffChannel,
        ])("resolves null when channel %s is missing", async (channelId) => {
            const { gateway, channels, userChannel, staffChannel } =
                createGateway();

            channels.delete(channelId);

            await expect(
                gateway.openThread("author", 1, "en"),
            ).resolves.toBeNull();
            expect(userChannel.created).toEqual([]);
            expect(staffChannel.sent).toEqual([]);
        });

        it("resolves null when a ticket channel is not a text channel", async () => {
            const { gateway, channels, forumTarget, userChannel } =
                createGateway();

            channels.set(
                Constants.supportTicketUserChannel,
                forumTarget.channel,
            );

            await expect(
                gateway.openThread("author", 1, "en"),
            ).resolves.toBeNull();
            expect(userChannel.created).toEqual([]);
        });
    });

    describe("publishTicket", () => {
        it("fills both messages, starts the staff thread and adds the author", async () => {
            const world = createGateway();
            const { gateway, staffChannel, userChannel, formatter, log } =
                world;
            const ticket = {
                ...world.addTicket().ticket,
                threadChannelId: "new",
                trackingMessageId: "newTracking",
            };
            const thread = userChannel.addThread("new", {
                name: "Ticket #1 (author)",
            });
            const panel = thread.addMessage("panel");
            const tracking = staffChannel.addMessage("newTracking");

            await gateway.publishTicket(ticket, "en");

            expect(panel.edits).toHaveLength(1);
            expect(panel.edits[0].content).toBe(formatter.formatWarn(notice));
            expect(panel.edits[0].embeds?.[0].data.title).toBe("Broken");
            expect(panel.edits[0].components).toEqual([]);
            expect(tracking.edits).toHaveLength(1);
            expect(tracking.edits[0].content).toBe("");
            expect(tracking.edits[0].embeds?.[0].data.title).toBe("Broken");
            expect(tracking.startThread).toHaveBeenCalledExactlyOnceWith({
                name: "Ticket #1 (author) - Staff Discussion",
                reason: "New ticket opened",
            });
            expect(log).toEqual([
                "panel edit",
                "panel pin",
                "newTracking edit",
                'newTracking startThread "Ticket #1 (author) - Staff Discussion"',
                "new addMember author",
            ]);
        });

        it.each([
            { threadChannelId: "gone" },
            { controlPanelMessageId: "gone" },
            { trackingMessageId: "gone" },
        ])("rejects when a part of the ticket is missing: %o", async (gone) => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            await expect(
                world.gateway.publishTicket({ ...ticket, ...gone }, "en"),
            ).rejects.toThrow();
            expect(world.log).toEqual([]);
        });
    });

    describe("discardMessages", () => {
        it("deletes the thread and the tracking message", async () => {
            const world = createGateway();
            const { ticket, userThread, tracking } = world.addTicket();

            await world.gateway.discardMessages(ticket);

            expect(userThread.delete).toHaveBeenCalledExactlyOnceWith(
                "Ticket creation failed",
            );
            expect(tracking.deleted).toBe(true);
        });

        it("still deletes the tracking message when the thread cannot be deleted", async () => {
            const world = createGateway();
            const { ticket, userThread, tracking } = world.addTicket();

            const error = new Error("failed");

            userThread.delete.mockRejectedValue(error);

            await expect(
                world.gateway.discardMessages(ticket),
            ).resolves.toBeUndefined();
            expect(tracking.deleted).toBe(true);
            expect(world.logger.error).toHaveBeenCalledExactlyOnceWith(
                expect.any(String),
                error,
            );
        });
    });

    describe("hasUserThread and hasStaffThread", () => {
        it("find the threads of a ticket", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            await expect(world.gateway.hasUserThread(ticket)).resolves.toBe(
                true,
            );
            await expect(world.gateway.hasStaffThread(ticket)).resolves.toBe(
                true,
            );
        });

        it("resolve false for a thread that is gone", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            world.userChannel.threads.clear();
            world.staffChannel.threads.clear();

            await expect(world.gateway.hasUserThread(ticket)).resolves.toBe(
                false,
            );
            await expect(world.gateway.hasStaffThread(ticket)).resolves.toBe(
                false,
            );
        });
    });

    describe("updateMessages", () => {
        it("edits the control panel and the tracking message", async () => {
            const world = createGateway();
            const { ticket, panel, tracking } = world.addTicket();

            await expect(
                world.gateway.updateMessages(ticket, "en"),
            ).resolves.toBe(true);

            expect(panel.edits[0].embeds?.[0].data.title).toBe("Broken");
            expect(tracking.edits[0].embeds?.[0].data.title).toBe("Broken");
            expect(
                world.presenter.buildControlPanelButtons,
            ).toHaveBeenCalledExactlyOnceWith(ticket, "en");
            expect(
                world.presenter.buildTrackingButtons,
            ).toHaveBeenCalledExactlyOnceWith(ticket);
        });

        it("unarchives the user thread before editing the control panel", async () => {
            const world = createGateway();
            const { ticket, userThread } = world.addTicket();

            userThread.archived = true;

            await expect(
                world.gateway.updateMessages(ticket, "en"),
            ).resolves.toBe(true);

            expect(world.log).toEqual([
                "thread setArchived false (Ticket updated)",
                "panel edit",
                "tracking edit",
            ]);
        });

        it("unarchives a user thread that was archived unnoticed", async () => {
            const world = createGateway();
            const { ticket, userThread, panel } = world.addTicket();

            userThread.archiveUnnoticed();

            await expect(
                world.gateway.updateMessages(ticket, "en"),
            ).resolves.toBe(true);
            expect(panel.edits).toHaveLength(1);
        });

        it("resolves false without the control panel", async () => {
            const world = createGateway();
            const { ticket, tracking } = world.addTicket();

            await expect(
                world.gateway.updateMessages(
                    { ...ticket, controlPanelMessageId: "gone" },
                    "en",
                ),
            ).resolves.toBe(false);
            expect(tracking.edits).toEqual([]);
        });

        it("resolves false without the tracking message", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            await expect(
                world.gateway.updateMessages(
                    { ...ticket, trackingMessageId: "gone" },
                    "en",
                ),
            ).resolves.toBe(false);
        });
    });

    describe("closeThreads", () => {
        it("locks, then archives both threads", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            await world.gateway.closeThreads(ticket);

            expect(world.log).toEqual([
                "thread setLocked true (Ticket closed)",
                "thread setArchived true (Ticket closed)",
                "tracking setLocked true (Ticket closed)",
                "tracking setArchived true (Ticket closed)",
            ]);
        });

        it("unarchives an archived but unlocked user thread to lock it", async () => {
            const world = createGateway();
            const { ticket, userThread } = world.addTicket();

            userThread.archived = true;

            await world.gateway.closeThreads(ticket);

            expect(userThread).toMatchObject({ locked: true, archived: true });
            expect(world.log.slice(0, 3)).toEqual([
                "thread setArchived false (Ticket closed)",
                "thread setLocked true (Ticket closed)",
                "thread setArchived true (Ticket closed)",
            ]);
        });

        it("closes a ticket when only the staff thread is archived and unlocked", async () => {
            const world = createGateway();
            const { ticket, userThread, staffThread } = world.addTicket();

            staffThread.archived = true;

            await world.gateway.closeThreads(ticket);

            expect(userThread).toMatchObject({ locked: true, archived: true });
            expect(staffThread).toMatchObject({ locked: true, archived: true });
            expect(world.log.slice(2)).toEqual([
                "tracking setArchived false (Ticket closed)",
                "tracking setLocked true (Ticket closed)",
                "tracking setArchived true (Ticket closed)",
            ]);
        });

        it("closes a ticket whose staff thread was archived unnoticed", async () => {
            const world = createGateway();
            const { ticket, staffThread } = world.addTicket();

            staffThread.archiveUnnoticed();

            await world.gateway.closeThreads(ticket);

            expect(staffThread).toMatchObject({ locked: true, archived: true });
        });

        it("closes the staff thread when the user thread is gone", async () => {
            const world = createGateway();
            const { ticket, staffThread } = world.addTicket();

            world.userChannel.threads.clear();

            await world.gateway.closeThreads(ticket);

            expect(staffThread).toMatchObject({ locked: true, archived: true });
        });

        it("leaves locked and archived threads alone", async () => {
            const world = createGateway();
            const { ticket, userThread, staffThread } = world.addTicket();

            for (const thread of [userThread, staffThread]) {
                thread.locked = true;
                thread.archived = true;
            }

            await world.gateway.closeThreads(ticket);

            expect(world.log).toEqual([]);
        });
    });

    describe("reopenThreads", () => {
        it("unarchives, then unlocks both threads", async () => {
            const world = createGateway();
            const { ticket, userThread, staffThread } = world.addTicket();

            for (const thread of [userThread, staffThread]) {
                thread.locked = true;
                thread.archived = true;
            }

            await world.gateway.reopenThreads(ticket);

            expect(world.log).toEqual([
                "thread setArchived false (Ticket reopened)",
                "thread setLocked false (Ticket reopened)",
                "tracking setArchived false (Ticket reopened)",
                "tracking setLocked false (Ticket reopened)",
            ]);
        });
    });

    describe("createMovedThread", () => {
        it("posts the control panel as the starter of a forum thread", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            const location = await world.gateway.createMovedThread(
                ticket,
                world.forumTarget.channel,
                "en",
            );

            const [{ options, thread }] = world.forumTarget.created;

            expect(options.name).toBe("Ticket #1 (author)");
            expect(options.type).toBeUndefined();
            expect(options.message?.embeds?.[0].data.title).toBe("Broken");
            expect(options.message?.content).toBeUndefined();
            expect(location).toEqual({
                guildChannelId: "forum-target",
                threadChannelId: thread.id,
                controlPanelMessageId: thread.id,
            });
            expect(world.log).toEqual([]);
            expect(thread.memberIds).toEqual([]);
        });

        it("posts and pins the control panel in a private thread of a text channel, and adds the author", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            const location = await world.gateway.createMovedThread(
                ticket,
                world.textTarget.channel,
                "en",
            );

            const [{ options, thread }] = world.textTarget.created;
            const [panel] = thread.sent;

            expect(options).toEqual({
                name: "Ticket #1 (author)",
                invitable: false,
                type: ChannelType.PrivateThread,
            });
            expect(panel.payload.content).toBe(
                world.formatter.formatWarn(notice),
            );
            expect(panel.payload.embeds?.[0].data.title).toBe("Broken");
            expect(panel.pinned).toBe(true);
            expect(thread.memberIds).toEqual(["author"]);
            expect(location).toEqual({
                guildChannelId: "text-target",
                threadChannelId: thread.id,
                controlPanelMessageId: panel.id,
            });
            // The buttons belong to the new thread.
            expect(
                world.presenter.buildControlPanelButtons,
            ).toHaveBeenCalledExactlyOnceWith(
                {
                    ...ticket,
                    guildChannelId: "text-target",
                    threadChannelId: thread.id,
                },
                "en",
            );
        });

        it.each(["send", "addMember"] as const)(
            "deletes the thread when %s fails",
            async (failure) => {
                const world = createGateway();
                const { ticket } = world.addTicket();

                world.failures[failure] = true;

                await expect(
                    world.gateway.createMovedThread(
                        ticket,
                        world.textTarget.channel,
                        "en",
                    ),
                ).resolves.toBeNull();
                expect(
                    world.textTarget.created[0].thread.delete,
                ).toHaveBeenCalledExactlyOnceWith("Ticket movement failed");
                expect(world.logger.error).toHaveBeenCalledExactlyOnceWith(
                    expect.any(String),
                    expect.any(Error),
                );
            },
        );

        it("resolves null when the thread cannot be created", async () => {
            const world = createGateway();
            const { ticket } = world.addTicket();

            world.textTarget.createThread.mockRejectedValue(
                new Error("failed"),
            );

            await expect(
                world.gateway.createMovedThread(
                    ticket,
                    world.textTarget.channel,
                    "en",
                ),
            ).resolves.toBeNull();
        });
    });

    describe("discardMovedThread", () => {
        it("deletes the new thread", async () => {
            const world = createGateway();
            const thread = world.textTarget.addThread("new");

            await world.gateway.discardMovedThread({
                guildChannelId: "text-target",
                threadChannelId: "new",
                controlPanelMessageId: "panel",
            });

            expect(thread.delete).toHaveBeenCalledExactlyOnceWith(
                "Ticket movement failed",
            );
        });
    });

    describe("retireThread", () => {
        it("points to the new thread, then locks and archives the old one", async () => {
            const world = createGateway();
            const { ticket, userThread } = world.addTicket();

            await world.gateway.retireThread(ticket, "new", "en");

            expect(userThread.sent[0].payload).toEqual({
                content: world.formatter.formatWarn(
                    "This ticket has been moved to %s.",
                    "<#new>",
                ),
            });
            expect(world.log).toEqual([
                "thread send",
                "thread setLocked true (Ticket moved)",
                "thread setArchived true (Ticket moved)",
            ]);
        });

        it("unarchives an archived thread first", async () => {
            const world = createGateway();
            const { ticket, userThread } = world.addTicket();

            userThread.archived = true;

            await world.gateway.retireThread(ticket, "new", "en");

            expect(world.log[0]).toBe(
                "thread setArchived false (Ticket moved)",
            );
            expect(userThread).toMatchObject({ locked: true, archived: true });
        });
    });
});
