import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";
import { createFakeSupportTicketPreset } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { createTestDatabases } from "@test/setup/createTestDatabases";
import { describe, expect, it } from "vitest";

describe("SupportTicketPresetRepository", () => {
    // The first run downloads the `mongod` binary, so starting can take long.
    const startTimeout = 600_000;

    async function createRepository(presets: DatabaseSupportTicketPreset[]) {
        const databases = await createTestDatabases({ mongo: true });

        await databases.instances.aliceDb
            .collection<DatabaseSupportTicketPreset>("supportticketpreset")
            .insertMany(presets);

        const container = await createTestContainer({
            instances: databases.instances,
        });

        return {
            repository: container.resolve(
                dependencyTokens.supportTicketPresetRepository,
            ),
            [Symbol.asyncDispose]: async () => {
                await container[Symbol.asyncDispose]();
                await databases[Symbol.asyncDispose]();
            },
        };
    }

    it(
        "finds a whole preset by ID and by name",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicketPreset(),
            ]);
            const whole = createFakeSupportTicketPreset();

            await expect(harness.repository.findById(1)).resolves.toMatchObject(
                whole,
            );
            await expect(
                harness.repository.findByName("Account Rebind"),
            ).resolves.toMatchObject(whole);
            await expect(harness.repository.findById(2)).resolves.toBeNull();
            await expect(
                harness.repository.findByName("Other"),
            ).resolves.toBeNull();
        },
        startTimeout,
    );

    it(
        "lists every preset",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicketPreset({ id: 1, name: "A" }),
                createFakeSupportTicketPreset({ id: 2, name: "B" }),
            ]);

            const presets = await harness.repository.listPresets();

            expect(presets.map((preset) => preset.name)).toEqual(["A", "B"]);
        },
        startTimeout,
    );

    it(
        "searches names regardless of case",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicketPreset(),
                createFakeSupportTicketPreset({ id: 2, name: "Other" }),
            ]);

            await expect(
                harness.repository.searchNames("rebind"),
            ).resolves.toEqual(["Account Rebind"]);
        },
        startTimeout,
    );

    it(
        "treats the text as a regular expression",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicketPreset(),
            ]);

            await expect(
                harness.repository.searchNames("^Acc.*d$"),
            ).resolves.toEqual(["Account Rebind"]);
        },
        startTimeout,
    );

    it(
        "returns at most 25 names",
        async () => {
            await using harness = await createRepository(
                Array.from({ length: 30 }, (_, index) =>
                    createFakeSupportTicketPreset({
                        id: index + 1,
                        name: `Preset ${(index + 1).toString()}`,
                    }),
                ),
            );

            await expect(
                harness.repository.searchNames("preset"),
            ).resolves.toHaveLength(25);
        },
        startTimeout,
    );

    it(
        "returns nothing for an invalid pattern",
        async () => {
            await using harness = await createRepository([
                createFakeSupportTicketPreset(),
            ]);

            await expect(harness.repository.searchNames("(")).resolves.toEqual(
                [],
            );
            // JavaScript accepts this one, but MongoDB does not.
            await expect(harness.repository.searchNames("[]")).resolves.toEqual(
                [],
            );
        },
        startTimeout,
    );
});
