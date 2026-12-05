import { getContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import type { Environment } from "@services/config/environmentSchema";
import { createPool, type Pool } from "mysql2/promise";

/**
 * Creates the connection pool of the game's database.
 *
 * The pool connects lazily, on its first query.
 *
 * @param env The validated environment variables.
 * @returns The pool.
 */
export function createOfficialPool(env: Environment): Pool {
    return createPool({
        user: env.OFFICIAL_DB_USERNAME,
        host: env.OFFICIAL_DB_HOSTNAME,
        database: env.OFFICIAL_DB_NAME,
        password: env.OFFICIAL_DB_PASSWORD,
        port: parseInt(env.OFFICIAL_DB_PORT ?? "") || undefined,
    });
}

/**
 * Gets the pool of the game's database from the current container.
 *
 * @returns The pool.
 */
export function getOfficialPool(): Pool {
    return getContainer().resolve(dependencyTokens.officialDb);
}
