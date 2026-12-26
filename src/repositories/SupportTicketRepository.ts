import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { Nullish } from "@structures/utils/Nullish";
import type { Snowflake } from "discord.js";
import type { Db, Filter, UpdateFilter } from "mongodb";
import { inject } from "@dependencies/inject";
import type {
    ISupportTicketRepository,
    TicketFilter,
    TicketKey,
    TicketLocation,
} from "./ISupportTicketRepository";

/**
 * An `ISupportTicketRepository` over the `supportticket` collection of Alice DB.
 */
@Injectable(dependencyTokens.supportTicketRepository)
export class SupportTicketRepository implements ISupportTicketRepository {
    constructor(
        @inject(dependencyTokens.aliceDb) private readonly aliceDb: Db,
    ) {}

    findByThreadChannel(
        threadChannelId: Snowflake,
    ): Promise<DatabaseSupportTicket | null> {
        return this.collection.findOne({ threadChannelId });
    }

    findByAuthor(
        authorId: Snowflake,
        ticketId: number,
    ): Promise<DatabaseSupportTicket | null> {
        return this.collection.findOne({ authorId, id: ticketId });
    }

    listByAuthor(
        authorId: Snowflake,
        status?: Nullish<SupportTicketStatus>,
    ): Promise<DatabaseSupportTicket[]> {
        return this.listNewestFirst({}, { authorId, status });
    }

    listByAssignee(
        assigneeId: Snowflake,
        filter: TicketFilter = {},
    ): Promise<DatabaseSupportTicket[]> {
        return this.listNewestFirst({ assigneeIds: assigneeId }, filter);
    }

    async getNextTicketId(authorId: Snowflake): Promise<number> {
        return (await this.collection.countDocuments({ authorId })) + 1;
    }

    async insertTicket(ticket: DatabaseSupportTicket): Promise<boolean> {
        // The driver adds `_id` to the document that it is given.
        const { acknowledged } = await this.collection.insertOne({ ...ticket });

        return acknowledged;
    }

    markClosed(key: TicketKey, closedAt: Date): Promise<boolean> {
        return this.updateTicket(key, {
            $set: { status: SupportTicketStatus.closed, closedAt },
        });
    }

    markOpen(key: TicketKey): Promise<boolean> {
        return this.updateTicket(key, {
            $set: { status: SupportTicketStatus.open },
            $unset: { closedAt: 1 },
        });
    }

    updateDetails(
        key: TicketKey,
        title: string,
        description: string,
    ): Promise<boolean> {
        return this.updateTicket(key, { $set: { title, description } });
    }

    updateLocation(
        key: TicketKey,
        {
            guildChannelId,
            threadChannelId,
            controlPanelMessageId,
        }: TicketLocation,
    ): Promise<boolean> {
        return this.updateTicket(key, {
            $set: { guildChannelId, threadChannelId, controlPanelMessageId },
        });
    }

    addAssignee(key: TicketKey, userId: Snowflake): Promise<boolean> {
        return this.updateTicket(key, {
            $addToSet: { assigneeIds: userId },
        });
    }

    removeAssignee(key: TicketKey, userId: Snowflake): Promise<boolean> {
        return this.updateTicket(key, { $pull: { assigneeIds: userId } });
    }

    // Callers pass whole tickets as keys, so the filter takes only the two
    // fields that identify one.
    private async updateTicket(
        { authorId, id }: TicketKey,
        update: UpdateFilter<DatabaseSupportTicket>,
    ): Promise<boolean> {
        const { acknowledged, matchedCount } = await this.collection.updateOne(
            { authorId, id },
            update,
        );

        return acknowledged && matchedCount === 1;
    }

    // Missing filters are left out of the query. The open status is `0`, so they
    // are compared with `null` instead of checked for truthiness.
    private listNewestFirst(
        query: Filter<DatabaseSupportTicket>,
        { authorId, status }: TicketFilter,
    ): Promise<DatabaseSupportTicket[]> {
        return this.collection
            .find({
                ...query,
                ...(authorId != null && { authorId }),
                ...(status != null && { status }),
            })
            .sort({ createdAt: -1 })
            .toArray();
    }

    private get collection() {
        return this.aliceDb.collection<DatabaseSupportTicket>("supportticket");
    }
}
