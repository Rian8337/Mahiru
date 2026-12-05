import { MongoConnections } from "@database/mongo/MongoConnections";
import { startTestMongo, type TestMongo } from "@test/setup/startTestMongo";
import {
    MongoClient,
    MongoNotConnectedError,
    MongoServerSelectionError,
} from "mongodb";
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from "vitest";

// A port that refuses connections, with a short timeout so the failure is fast.
const unreachableUri =
    "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=500&connectTimeoutMS=500";

describe("MongoConnections", () => {
    let mongo: TestMongo;

    beforeAll(async () => {
        mongo = await startTestMongo();
    }, 600_000);

    afterAll(async () => {
        await mongo[Symbol.asyncDispose]();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("connects both databases with the fixed names", async () => {
        await using connections = await MongoConnections.connect({
            aliceUri: mongo.uri,
            elainaUri: mongo.uri,
        });

        expect(connections.aliceDb.databaseName).toBe("AliceDB");
        expect(connections.elainaDb.databaseName).toBe("ElainaDB");

        await expect(
            connections.aliceDb.command({ ping: 1 }),
        ).resolves.toMatchObject({ ok: 1 });
        await expect(
            connections.elainaDb.command({ ping: 1 }),
        ).resolves.toMatchObject({ ok: 1 });
    });

    it("closes the first client if the second connection fails", async () => {
        const closeSpy = vi.spyOn(MongoClient.prototype, "close");

        await expect(
            MongoConnections.connect({
                aliceUri: unreachableUri,
                elainaUri: mongo.uri,
            }),
        ).rejects.toBeInstanceOf(MongoServerSelectionError);

        // Elaina DB connects first, so its client is the one that has to be closed.
        const closedClients = closeSpy.mock.contexts as MongoClient[];
        const elainaClient = closedClients.find((client) =>
            client.options.hosts.some(
                (host) => host.toString() === new URL(mongo.uri).host,
            ),
        );

        // Elaina DB connects first, so its client is the one that has to be closed.
        expect(elainaClient).toBeDefined();

        // A closed client refuses operations instead of reconnecting.
        await expect(
            elainaClient!.db().command({ ping: 1 }),
        ).rejects.toBeInstanceOf(MongoNotConnectedError);
    });

    it("dispose closes both clients", async () => {
        const connections = await MongoConnections.connect({
            aliceUri: mongo.uri,
            elainaUri: mongo.uri,
        });

        await connections[Symbol.asyncDispose]();

        await expect(
            connections.aliceDb.command({ ping: 1 }),
        ).rejects.toBeInstanceOf(MongoNotConnectedError);
        await expect(
            connections.elainaDb.command({ ping: 1 }),
        ).rejects.toBeInstanceOf(MongoNotConnectedError);
    });

    it("dispose can be called more than once", async () => {
        const connections = await MongoConnections.connect({
            aliceUri: mongo.uri,
            elainaUri: mongo.uri,
        });

        await connections[Symbol.asyncDispose]();

        await expect(
            connections[Symbol.asyncDispose](),
        ).resolves.toBeUndefined();
    });

    it("dispose closes the other client and reports the error if one fails to close", async () => {
        const connections = await MongoConnections.connect({
            aliceUri: mongo.uri,
            elainaUri: mongo.uri,
        });

        const failure = new Error("close failed");
        const closeSpy = vi
            .spyOn(MongoClient.prototype, "close")
            .mockRejectedValueOnce(failure);

        await expect(connections[Symbol.asyncDispose]()).rejects.toBe(failure);

        // Both closes were attempted, and the second one went through.
        expect(closeSpy).toHaveBeenCalledTimes(2);
        const attempted = closeSpy.mock.contexts as MongoClient[];

        await expect(
            attempted[1].db().command({ ping: 1 }),
        ).rejects.toBeInstanceOf(MongoNotConnectedError);

        // The client whose close failed is still open, so a retry closes it.
        await expect(
            connections[Symbol.asyncDispose](),
        ).resolves.toBeUndefined();
        await expect(
            attempted[0].db().command({ ping: 1 }),
        ).rejects.toBeInstanceOf(MongoNotConnectedError);
    });

    it("dispose reports both errors if both fail to close", async () => {
        const connections = await MongoConnections.connect({
            aliceUri: mongo.uri,
            elainaUri: mongo.uri,
        });

        const first = new Error("first");
        const second = new Error("second");

        const closeSpy = vi
            .spyOn(MongoClient.prototype, "close")
            .mockRejectedValueOnce(first)
            .mockRejectedValueOnce(second);

        const error = await connections[Symbol.asyncDispose]().catch(
            (e: unknown) => e,
        );

        expect(error).toBeInstanceOf(AggregateError);
        expect((error as AggregateError).errors).toEqual([first, second]);

        // The mocked closes never reached the driver, so release the real clients.
        closeSpy.mockRestore();
        await connections[Symbol.asyncDispose]();
    });
});
