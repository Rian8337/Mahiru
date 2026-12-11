import { MongoConnections } from "@database/mongo/MongoConnections";
import type { RuntimeInstances } from "@dependencies/RuntimeInstances";
import { startTestMongo } from "./startTestMongo";

/**
 * Which databases `createTestDatabases` starts.
 */
export interface TestDatabasesOptions {
    /**
     * Whether to start MongoDB, which holds Alice DB and Elaina DB.
     */
    readonly mongo?: boolean;

    /**
     * Not supported yet. Asking for it is a type error, and throws if the
     * type check was bypassed.
     */
    readonly mysql?: never;
}

type MongoInstances = Pick<RuntimeInstances, "aliceDb" | "elainaDb">;

/**
 * Throwaway databases for integration tests.
 *
 * Dispose it, with `await using` or from `afterAll`, to close the
 * connections and stop the servers.
 */
export interface TestDatabases<
    Options extends TestDatabasesOptions = TestDatabasesOptions,
> extends AsyncDisposable {
    /**
     * The runtime instances of the databases that were requested, ready to
     * pass as `createTestContainer({ instances })`. A database that was not
     * requested is absent.
     */
    readonly instances: Options["mongo"] extends true ? MongoInstances : object;
}

/**
 * Starts throwaway databases and connects to them.
 *
 * `mongo` starts one MongoDB server that holds both Alice DB and Elaina DB,
 * under their real names. The first start downloads the `mongod` binary if it
 * is not cached, which can take a while. Give each test file its own databases,
 * so that files running in parallel do not share data.
 *
 * @param options The databases to start.
 * @returns The databases, which are stopped when the result is disposed.
 * @throws When a database that is not supported yet is requested.
 */
export async function createTestDatabases<
    const Options extends TestDatabasesOptions,
>(options: Options): Promise<TestDatabases<Options>> {
    if (options.mysql !== undefined) {
        throw new Error("MySQL test databases are not supported yet.");
    }

    // Everything that was started is released if a later start fails, and on
    // disposal, in reverse order of starting.
    const stack = new AsyncDisposableStack();

    try {
        const instances: Partial<MongoInstances> = {};

        if (options.mongo) {
            const mongo = stack.use(await startTestMongo());
            const connections = stack.use(
                await MongoConnections.connect({
                    aliceUri: mongo.uri,
                    elainaUri: mongo.uri,
                }),
            );

            instances.aliceDb = connections.aliceDb;
            instances.elainaDb = connections.elainaDb;
        }

        // `instances` only has what `Options` requested, which the compiler
        // cannot follow through the conditions above.
        return {
            instances,
            [Symbol.asyncDispose]: () => stack.disposeAsync(),
        } as TestDatabases<Options>;
    } catch (e) {
        await stack.disposeAsync();

        throw e;
    }
}
