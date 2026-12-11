import { createTestDatabases } from "@test/setup/createTestDatabases";
import { describe, expect, it } from "vitest";

describe("createTestDatabases", () => {
    it("exposes the Mongo databases on one server", async () => {
        await using databases = await createTestDatabases({ mongo: true });

        const { aliceDb, elainaDb } = databases.instances;

        expect(aliceDb.databaseName).toBe("AliceDB");
        expect(elainaDb.databaseName).toBe("ElainaDB");

        await expect(aliceDb.command({ ping: 1 })).resolves.toMatchObject({
            ok: 1,
        });
        await expect(elainaDb.command({ ping: 1 })).resolves.toMatchObject({
            ok: 1,
        });
    }, 600_000);

    it("exposes nothing that was not requested", async () => {
        await using databases = await createTestDatabases({});

        expect(databases.instances).toEqual({});
    });

    it("does not support MySQL yet", async () => {
        await expect(
            // @ts-expect-error MySQL is not supported yet, so requesting it is a type error.
            createTestDatabases({ mysql: true }),
        ).rejects.toThrow("not supported yet");
    });
});
