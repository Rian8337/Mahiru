import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseUserBind } from "@structures/database/elainaDb/DatabaseUserBind";
import { createTestContainer } from "@test/setup/createTestContainer";
import { createTestDatabases } from "@test/setup/createTestDatabases";
import { describe, expect, it } from "vitest";

describe("UserBindRepository", () => {
    // The first run downloads the `mongod` binary, so starting can take long.
    const startTimeout = 600_000;

    async function createRepository(binds: DatabaseUserBind[]) {
        const databases = await createTestDatabases({ mongo: true });

        await databases.instances.elainaDb
            .collection<DatabaseUserBind>("userbind")
            .insertMany(binds);

        const container = await createTestContainer({
            instances: databases.instances,
        });

        return {
            repository: container.resolve(dependencyTokens.userBindRepository),
            [Symbol.asyncDispose]: async () => {
                await container[Symbol.asyncDispose]();
                await databases[Symbol.asyncDispose]();
            },
        };
    }

    it(
        "finds the Discord ID that a UID is bound to",
        async () => {
            await using harness = await createRepository([
                { discordid: "first", uid: 1, username: "a" },
                { discordid: "second", uid: 2, username: "b" },
            ]);

            await expect(
                harness.repository.findDiscordIdByUid(2),
            ).resolves.toBe("second");
            await expect(
                harness.repository.findDiscordIdByUid(3),
            ).resolves.toBeNull();
        },
        startTimeout,
    );
});
