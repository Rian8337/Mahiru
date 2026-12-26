import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseBoosterRole } from "@structures/database/aliceDb/DatabaseBoosterRole";
import type { Snowflake } from "discord.js";
import type { Db } from "mongodb";
import { inject } from "@dependencies/inject";
import type { IBoosterRoleRepository } from "./IBoosterRoleRepository";

/**
 * An `IBoosterRoleRepository` over the `boosterrole` collection of Alice DB.
 */
@Injectable(dependencyTokens.boosterRoleRepository)
export class BoosterRoleRepository implements IBoosterRoleRepository {
    constructor(
        @inject(dependencyTokens.aliceDb) private readonly aliceDb: Db,
    ) {}

    findByDiscordId(discordId: Snowflake): Promise<DatabaseBoosterRole | null> {
        return this.collection.findOne({ discordId });
    }

    countRoles(): Promise<number> {
        return this.collection.countDocuments();
    }

    async insertRole(role: DatabaseBoosterRole): Promise<void> {
        await this.collection.insertOne({ ...role });
    }

    async deleteByDiscordId(discordId: Snowflake): Promise<void> {
        await this.collection.deleteOne({ discordId });
    }

    private get collection() {
        return this.aliceDb.collection<DatabaseBoosterRole>("boosterrole");
    }
}
