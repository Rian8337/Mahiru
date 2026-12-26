import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Db } from "mongodb";
import { inject } from "@dependencies/inject";
import type { IDatabaseHealthRepository } from "./IDatabaseHealthRepository";

/**
 * An `IDatabaseHealthRepository` that sends MongoDB's `ping` command.
 */
@Injectable(dependencyTokens.databaseHealthRepository)
export class DatabaseHealthRepository implements IDatabaseHealthRepository {
    constructor(
        @inject(dependencyTokens.aliceDb) private readonly aliceDb: Db,
        @inject(dependencyTokens.elainaDb) private readonly elainaDb: Db,
    ) {}

    async pingElainaDb(): Promise<void> {
        await this.elainaDb.command({ ping: 1 });
    }

    async pingAliceDb(): Promise<void> {
        await this.aliceDb.command({ ping: 1 });
    }
}
