import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseUserBind } from "@structures/database/elainaDb/DatabaseUserBind";
import type { Snowflake } from "discord.js";
import type { Db } from "mongodb";
import { inject } from "@dependencies/inject";
import type { IUserBindRepository } from "./IUserBindRepository";

/**
 * An `IUserBindRepository` over the `userbind` collection of Elaina DB.
 */
@Injectable(dependencyTokens.userBindRepository)
export class UserBindRepository implements IUserBindRepository {
    constructor(
        @inject(dependencyTokens.elainaDb) private readonly elainaDb: Db,
    ) {}

    async findDiscordIdByUid(uid: number): Promise<Snowflake | null> {
        const bind = await this.elainaDb
            .collection<DatabaseUserBind>("userbind")
            .findOne({ uid }, { projection: { _id: 0, discordid: 1 } });

        return bind?.discordid ?? null;
    }
}
