import { Constants } from "@core/Constants";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { Language } from "@localization/base/Language";
import type { TicketLocation } from "@repositories/ISupportTicketRepository";
import type { II18nService } from "@services/i18n/II18nService";
import type { ILogger } from "@services/logging/ILogger";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import {
    AnyThreadChannel,
    channelMention,
    ChannelType,
    ForumChannel,
    TextChannel,
    type Snowflake,
} from "discord.js";
import { inject } from "@dependencies/inject";
import type { ISupportTicketPresenter } from "./ISupportTicketPresenter";
import type {
    ISupportTicketThreadGateway,
    NewTicketMessages,
} from "./ISupportTicketThreadGateway";

// It is narrow so that tests can pass a plain object. A type test checks that a
// real `Bot` is assignable to it, as `@inject` does not.
/**
 * The part of the Discord client that the gateway uses.
 */
export interface GatewayClient {
    readonly guilds: {
        fetch(guildId: Snowflake): Promise<{
            readonly channels: {
                fetch(channelId: Snowflake): Promise<unknown>;
            };
        }>;
    };
}

/**
 * An `ISupportTicketThreadGateway` for the ticket channels of the main server.
 */
@Injectable(dependencyTokens.supportTicketThreadGateway)
export class SupportTicketThreadGateway implements ISupportTicketThreadGateway {
    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: GatewayClient,
        @inject(dependencyTokens.supportTicketPresenter)
        private readonly presenter: ISupportTicketPresenter,
        @inject(dependencyTokens.messageFormatter)
        private readonly formatter: IMessageFormatter,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    async openThread(
        authorId: Snowflake,
        ticketId: number,
        language: Language,
    ): Promise<NewTicketMessages | null> {
        const userChannel = await this.fetchTextChannel(
            Constants.supportTicketUserChannel,
        );
        const staffChannel = await this.fetchTextChannel(
            Constants.supportTicketStaffChannel,
        );

        if (!userChannel || !staffChannel) {
            return null;
        }

        const thread = await userChannel.threads.create({
            name: this.buildThreadName(authorId, ticketId),
            invitable: false,
            type: ChannelType.PrivateThread,
            reason: "New ticket opened",
        });
        const content = this.i18n.translate(
            language,
            "supportTicket:pleaseWait",
        );
        const controlPanelMessage = await thread.send({ content });
        const trackingMessage = await staffChannel.send({ content });

        return {
            guildChannelId: userChannel.id,
            threadChannelId: thread.id,
            controlPanelMessageId: controlPanelMessage.id,
            trackingMessageId: trackingMessage.id,
        };
    }

    async publishTicket(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<void> {
        const thread = await this.fetchUserThread(ticket);
        const controlPanelMessage = await thread?.messages.fetch(
            ticket.controlPanelMessageId,
        );
        const trackingMessage = await this.fetchTrackingMessage(ticket);

        if (!thread || !controlPanelMessage || !trackingMessage) {
            throw new Error("The messages of the new ticket are missing");
        }

        await controlPanelMessage.edit(
            this.buildControlPanel(ticket, language),
        );
        await controlPanelMessage.pin();

        await trackingMessage.edit({
            content: "",
            embeds: [this.presenter.buildStaffEmbed(ticket)],
            components: this.presenter.buildTrackingButtons(ticket),
        });
        await trackingMessage.startThread({
            name: thread.name + " - Staff Discussion",
            reason: "New ticket opened",
        });

        await thread.members.add(ticket.authorId);
    }

    async discardMessages(messages: NewTicketMessages): Promise<void> {
        const thread = await this.fetchUserThread(messages);
        const trackingMessage = await this.fetchTrackingMessage(messages);

        await this.tryDelete(() => thread?.delete("Ticket creation failed"));
        await this.tryDelete(() => trackingMessage?.delete());
    }

    async hasUserThread(ticket: DatabaseSupportTicket): Promise<boolean> {
        return (await this.fetchUserThread(ticket)) !== null;
    }

    async hasStaffThread(ticket: DatabaseSupportTicket): Promise<boolean> {
        return (await this.fetchStaffThread(ticket)) !== null;
    }

    async updateMessages(
        ticket: DatabaseSupportTicket,
        language: Language,
    ): Promise<boolean> {
        const thread = await this.fetchUserThread(ticket);
        const controlPanelMessage = await thread?.messages
            .fetch(ticket.controlPanelMessageId)
            .catch(() => null);

        if (!thread || !controlPanelMessage) {
            return false;
        }

        await this.unarchive(thread, "Ticket updated");
        await controlPanelMessage.edit({
            embeds: [this.presenter.buildUserEmbed(ticket, language)],
            components: this.presenter.buildControlPanelButtons(
                ticket,
                language,
            ),
        });

        const trackingMessage = await this.fetchTrackingMessage(ticket);

        if (!trackingMessage) {
            return false;
        }

        await trackingMessage.edit({
            embeds: [this.presenter.buildStaffEmbed(ticket)],
            components: this.presenter.buildTrackingButtons(ticket),
        });

        return true;
    }

    async closeThreads(ticket: DatabaseSupportTicket): Promise<void> {
        for (const thread of await this.fetchThreads(ticket)) {
            if (!thread.locked) {
                await this.unarchive(thread, "Ticket closed");
                await thread.setLocked(true, "Ticket closed");
            }

            if (!thread.archived) {
                await thread.setArchived(true, "Ticket closed");
            }
        }
    }

    async reopenThreads(ticket: DatabaseSupportTicket): Promise<void> {
        for (const thread of await this.fetchThreads(ticket)) {
            await thread.setArchived(false, "Ticket reopened");
            await thread.setLocked(false, "Ticket reopened");
        }
    }

    async createMovedThread(
        ticket: DatabaseSupportTicket,
        channel: TextChannel | ForumChannel,
        language: Language,
    ): Promise<TicketLocation | null> {
        const name = this.buildThreadName(ticket.authorId, ticket.id);

        if (channel instanceof ForumChannel) {
            // The thread ID is not known yet, so the buttons still belong to
            // the old thread until the messages are updated.
            const post = await channel.threads
                .create({
                    name,
                    message: {
                        embeds: [
                            this.presenter.buildUserEmbed(ticket, language),
                        ],
                        components: this.presenter.buildControlPanelButtons(
                            ticket,
                            language,
                        ),
                    },
                })
                .catch(() => null);

            // The starter message of a forum thread has the ID of the thread.
            return (
                post && {
                    guildChannelId: channel.id,
                    threadChannelId: post.id,
                    controlPanelMessageId: post.id,
                }
            );
        }

        const thread = await channel.threads
            .create({
                name,
                invitable: false,
                type: ChannelType.PrivateThread,
            })
            .catch(() => null);

        if (!thread) {
            return null;
        }

        const location = {
            guildChannelId: channel.id,
            threadChannelId: thread.id,
        };

        // A private thread that is only half set up would lock the author out,
        // so it is deleted.
        try {
            const controlPanelMessage = await thread.send(
                this.buildControlPanel({ ...ticket, ...location }, language),
            );

            await controlPanelMessage.pin();
            await thread.members.add(ticket.authorId);

            return {
                ...location,
                controlPanelMessageId: controlPanelMessage.id,
            };
        } catch (error) {
            this.logger.error(
                "Could not set up the thread of a moved ticket:",
                error,
            );
            await this.tryDelete(() => thread.delete("Ticket movement failed"));

            return null;
        }
    }

    async discardMovedThread(location: TicketLocation): Promise<void> {
        const thread = await this.fetchUserThread(location);

        await this.tryDelete(() => thread?.delete("Ticket movement failed"));
    }

    async retireThread(
        ticket: DatabaseSupportTicket,
        newThreadChannelId: Snowflake,
        language: Language,
    ): Promise<void> {
        const thread = await this.fetchUserThread(ticket);

        if (!thread) {
            return;
        }

        await this.unarchive(thread, "Ticket moved");
        await thread.send({
            content: this.formatter.formatWarn(
                this.i18n.translate(
                    language,
                    "supportTicket:ticketMovedNotice",
                ),
                channelMention(newThreadChannelId),
            ),
        });
        await thread.setLocked(true, "Ticket moved");
        await thread.setArchived(true, "Ticket moved");
    }

    // A failed cleanup is only logged, so that it does not hide the failure that
    // made it necessary.
    private async tryDelete(
        remove: () => Promise<unknown> | undefined,
    ): Promise<void> {
        try {
            await remove();
        } catch (error) {
            this.logger.error(
                "Could not clean up after a failed ticket operation:",
                error,
            );
        }
    }

    // Discord rejects edits and locks in an archived thread (error 50083).
    private async unarchive(
        thread: AnyThreadChannel,
        reason: string,
    ): Promise<void> {
        if (thread.archived) {
            await thread.setArchived(false, reason);
        }
    }

    // The message that a user controls their ticket from, as it is first posted.
    private buildControlPanel(
        ticket: DatabaseSupportTicket,
        language: Language,
    ) {
        return {
            content: this.formatter.formatWarn(
                // The notice is only in English.
                this.i18n.translate("en", "supportTicket:controlPanelNotice"),
            ),
            embeds: [this.presenter.buildUserEmbed(ticket, language)],
            components: this.presenter.buildControlPanelButtons(
                ticket,
                language,
            ),
        };
    }

    private buildThreadName(authorId: Snowflake, ticketId: number): string {
        return `Ticket #${ticketId.toString()} (${authorId})`;
    }

    // A channel that cannot be fetched counts as missing, as do the threads and
    // messages below.
    private async fetchChannel(
        channelId: Snowflake,
    ): Promise<TextChannel | ForumChannel | null> {
        const guild = await this.client.guilds
            .fetch(Constants.mainServer)
            .catch(() => null);
        const channel = await guild?.channels
            .fetch(channelId)
            .catch(() => null);

        return channel instanceof TextChannel || channel instanceof ForumChannel
            ? channel
            : null;
    }

    private async fetchTextChannel(
        channelId: Snowflake,
    ): Promise<TextChannel | null> {
        const channel = await this.fetchChannel(channelId);

        return channel instanceof TextChannel ? channel : null;
    }

    // Threads are fetched past the cache, because the cached `archived` can be
    // outdated when Discord archives a thread by itself.
    private async fetchUserThread({
        guildChannelId,
        threadChannelId,
    }:
        | TicketLocation
        | DatabaseSupportTicket): Promise<AnyThreadChannel | null> {
        const channel = await this.fetchChannel(guildChannelId);
        const thread = await channel?.threads
            .fetch(threadChannelId, { force: true })
            .catch(() => null);

        return thread ?? null;
    }

    // The staff thread is started from the tracking message, so it has its ID.
    private async fetchStaffThread({
        trackingMessageId,
    }: DatabaseSupportTicket): Promise<AnyThreadChannel | null> {
        const channel = await this.fetchTextChannel(
            Constants.supportTicketStaffChannel,
        );
        const thread = await channel?.threads
            .fetch(trackingMessageId, { force: true })
            .catch(() => null);

        return thread ?? null;
    }

    private async fetchThreads(
        ticket: DatabaseSupportTicket,
    ): Promise<AnyThreadChannel[]> {
        const threads = [
            await this.fetchUserThread(ticket),
            await this.fetchStaffThread(ticket),
        ];

        return threads.filter((thread) => thread !== null);
    }

    private async fetchTrackingMessage({
        trackingMessageId,
    }: Pick<DatabaseSupportTicket, "trackingMessageId">) {
        const channel = await this.fetchTextChannel(
            Constants.supportTicketStaffChannel,
        );

        return (
            (await channel?.messages
                .fetch(trackingMessageId)
                .catch(() => null)) ?? null
        );
    }
}
