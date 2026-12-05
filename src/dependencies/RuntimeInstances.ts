import type { Bot } from "@core/Bot";
import type { IConfigService } from "@services/config/IConfigService";
import type { Db } from "mongodb";
import type { Pool } from "mysql2/promise";

/**
 * Dependencies that only exist after an async step at runtime, such as a
 * connected database or the constructed client.
 */
export interface RuntimeInstances {
    /**
     * The validated configuration, which is built from the environment before anything else.
     */
    config: IConfigService;

    /**
     * The Discord client, which is only available after the bot has been constructed and logged in.
     */
    discordClient: Bot;

    /**
     * The Alice database, which is only available after the bot has connected to it.
     */
    aliceDb: Db;

    /**
     * The Elaina database, which is only available after the bot has connected to it.
     */
    elainaDb: Db;

    /**
     * The official game database, which is only available after the bot has connected to it.
     */
    officialDb: Pool;
}
