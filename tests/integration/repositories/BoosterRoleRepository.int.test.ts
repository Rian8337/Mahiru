import { dependencyTokens } from "@dependencies/tokens";
import { createTestContainer } from "@test/setup/createTestContainer";
import { createTestDatabases } from "@test/setup/createTestDatabases";
import { describe, expect, it } from "vitest";

describe("BoosterRoleRepository", () => {
    // The first run downloads the `mongod` binary, so starting can take long.
    const startTimeout = 600_000;

    it(
        "insert, find, count, delete round-trip",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            await using container = await createTestContainer({
                instances: databases.instances,
            });

            const repository = container.resolve(
                dependencyTokens.boosterRoleRepository,
            );

            await expect(repository.countRoles()).resolves.toBe(0);
            await expect(repository.findByDiscordId("u1")).resolves.toBeNull();

            await repository.insertRole({ discordId: "u1", roleId: "r1" });
            await repository.insertRole({ discordId: "u2", roleId: "r2" });

            await expect(repository.countRoles()).resolves.toBe(2);
            await expect(
                repository.findByDiscordId("u1"),
            ).resolves.toMatchObject({ discordId: "u1", roleId: "r1" });

            await repository.deleteByDiscordId("u1");

            await expect(repository.findByDiscordId("u1")).resolves.toBeNull();
            await expect(
                repository.findByDiscordId("u2"),
            ).resolves.toMatchObject({ discordId: "u2", roleId: "r2" });
            await expect(repository.countRoles()).resolves.toBe(1);
        },
        startTimeout,
    );

    it(
        "stores a plain document in the boosterrole collection of Alice DB",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            await using container = await createTestContainer({
                instances: databases.instances,
            });

            await container
                .resolve(dependencyTokens.boosterRoleRepository)
                .insertRole({ discordId: "u1", roleId: "r1" });

            const stored = await databases.instances.aliceDb
                .collection("boosterrole")
                .find({}, { projection: { _id: 0 } })
                .toArray();

            expect(stored).toEqual([{ discordId: "u1", roleId: "r1" }]);
        },
        startTimeout,
    );

    it(
        "does nothing when deleting a record that does not exist",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            await using container = await createTestContainer({
                instances: databases.instances,
            });

            const repository = container.resolve(
                dependencyTokens.boosterRoleRepository,
            );

            await expect(
                repository.deleteByDiscordId("nobody"),
            ).resolves.toBeUndefined();
        },
        startTimeout,
    );
});
