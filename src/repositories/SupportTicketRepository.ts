import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import type { Nullish } from "@structures/utils/Nullish";
import type { Snowflake } from "discord.js";
import type { Db, Filter } from "mongodb";
import { inject } from "tsyringe";
import type {
    ISupportTicketRepository,
    TicketFilter,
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
