import { MongoNotConnectedError } from "mongodb";
import { dependencyTokens } from "@dependencies/tokens";
import { createTestContainer } from "@test/setup/createTestContainer";
import { createTestDatabases } from "@test/setup/createTestDatabases";
import { describe, expect, it, vi } from "vitest";

describe("DatabaseHealthRepository", () => {
    // The first run downloads the `mongod` binary, so starting can take long.
    const startTimeout = 600_000;

    it(
        "pings both databases",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            await using container = await createTestContainer({
                instances: databases.instances,
            });

            const repository = container.resolve(
                dependencyTokens.databaseHealthRepository,
            );

            await expect(repository.pingElainaDb()).resolves.toBeUndefined();
            await expect(repository.pingAliceDb()).resolves.toBeUndefined();
        },
        startTimeout,
    );

    it(
        "pings the database it is named after",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            await using container = await createTestContainer({
                instances: databases.instances,
            });

            const { aliceDb, elainaDb } = databases.instances;
            const pingAlice = vi.spyOn(aliceDb, "command");
            const pingElaina = vi.spyOn(elainaDb, "command");

            const repository = container.resolve(
                dependencyTokens.databaseHealthRepository,
            );

            await repository.pingAliceDb();

            expect(pingAlice).toHaveBeenCalledExactlyOnceWith({ ping: 1 });
            expect(pingElaina).not.toHaveBeenCalled();

            await repository.pingElainaDb();

            expect(pingElaina).toHaveBeenCalledExactlyOnceWith({ ping: 1 });
        },
        startTimeout,
    );

    it(
        "fails when the database is unreachable",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            await using container = await createTestContainer({
                instances: databases.instances,
            });
            const repository = container.resolve(
                dependencyTokens.databaseHealthRepository,
            );

            // Disposing is safe to repeat, so the `await using` above is a
            // safety net for a failure before this point.
            await databases[Symbol.asyncDispose]();

            await expect(repository.pingAliceDb()).rejects.toThrow(
                MongoNotConnectedError,
            );
        },
        startTimeout,
    );
});
