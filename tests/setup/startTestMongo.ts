import { MongoMemoryServer } from "mongodb-memory-server";

/**
 * A throwaway MongoDB server for integration tests.
 */
export interface TestMongo extends AsyncDisposable {
    /**
     * The connection URI of the server.
     */
    readonly uri: string;
}

/**
 * Starts a throwaway MongoDB server on a free port.
 *
 * The server is stopped and its data removed when the result is disposed,
 * either with `await using` or from `afterAll`. The first start downloads the
 * `mongod` binary if it is not cached.
 */
export async function startTestMongo(): Promise<TestMongo> {
    const server = await MongoMemoryServer.create();

    return {
        uri: server.getUri(),
        [Symbol.asyncDispose]: async () => {
            await server.stop({ doCleanup: true });
        },
    };
}
