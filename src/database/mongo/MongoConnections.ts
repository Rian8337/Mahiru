import type { Environment } from "@services/config/environmentSchema";
import consola from "consola";
import { Db, MongoClient } from "mongodb";

/**
 * Connection strings for the MongoDB clusters.
 */
export interface MongoConnectionSettings {
    /**
     * The connection string of the cluster that holds Alice DB.
     */
    aliceUri: string;

    /**
     * The connection string of the cluster that holds Elaina DB.
     */
    elainaUri: string;
}

/**
 * Owns the connections to Alice DB and Elaina DB.
 *
 * Dispose it to close both connections, which is safe to do more than once.
 */
export class MongoConnections implements AsyncDisposable {
    /**
     * Builds the connection strings of the production clusters.
     *
     * @param env The validated environment, which provides the cluster credentials.
     * @returns The connection strings.
     */
    static buildUris(env: Environment): MongoConnectionSettings {
        return {
            aliceUri:
                "mongodb+srv://" +
                env.ALICE_DB_KEY +
                "@alicedb-hoexz.gcp.mongodb.net/test?retryWrites=true&w=majority",
            elainaUri:
                "mongodb://" +
                env.ELAINA_DB_KEY +
                "@elainadb-shard-00-00-r6qx3.mongodb.net:27017,elainadb-shard-00-01-r6qx3.mongodb.net:27017,elainadb-shard-00-02-r6qx3.mongodb.net:27017/test?ssl=true&replicaSet=ElainaDB-shard-0&authSource=admin&retryWrites=true",
        };
    }

    /**
     * Connects to Elaina DB, then to Alice DB.
     *
     * If either connection fails, no connection is left open.
     *
     * @param settings The connection strings.
     * @returns The open connections.
     * @throws The error of the connection that failed.
     */
    static async connect(
        settings: MongoConnectionSettings,
    ): Promise<MongoConnections> {
        const elainaClient = await new MongoClient(settings.elainaUri, {
            ignoreUndefined: true,
        }).connect();

        consola.success("Connection to Elaina DB established");

        let aliceClient: MongoClient;

        try {
            aliceClient = await new MongoClient(settings.aliceUri, {
                ignoreUndefined: true,
            }).connect();
        } catch (e) {
            // A failure to close must not hide the connection error that caused it.
            await elainaClient.close().catch(() => undefined);

            throw e;
        }

        consola.success("Connection to Alice DB established");

        return new MongoConnections(aliceClient, elainaClient);
    }

    /**
     * The Alice DB database.
     */
    readonly aliceDb: Db;

    /**
     * The Elaina DB database.
     */
    readonly elainaDb: Db;

    private constructor(
        private readonly aliceClient: MongoClient,
        private readonly elainaClient: MongoClient,
    ) {
        this.aliceDb = aliceClient.db("AliceDB");
        this.elainaDb = elainaClient.db("ElainaDB");
    }

    /**
     * Closes both connections.
     *
     * Both are always attempted, even if one fails to close.
     *
     * @throws The error of the connection that failed to close, or an
     * `AggregateError` of both errors if both failed.
     */
    async [Symbol.asyncDispose]() {
        const results = await Promise.allSettled([
            this.aliceClient.close(),
            this.elainaClient.close(),
        ]);

        const errors = results
            .filter((r) => r.status === "rejected")
            .map((r) => r.reason as unknown);

        if (errors.length === 1) {
            throw errors[0];
        }

        if (errors.length > 1) {
            throw new AggregateError(errors, "Failed to close Mongo clients");
        }
    }
}
