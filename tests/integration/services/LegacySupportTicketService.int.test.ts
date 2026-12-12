import { DatabaseManager } from "@database/DatabaseManager";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { LegacySupportTicketService } from "@services/tickets/LegacySupportTicketService";
import { createFakeSupportTicket } from "@test/fakes";
import {
    createTestDatabases,
    type TestDatabases,
} from "@test/setup/createTestDatabases";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe("LegacySupportTicketService lookup", () => {
    const service = new LegacySupportTicketService();
    let databases: TestDatabases<{ mongo: true }> | undefined;

    // The first run downloads the `mongod` binary, so starting can take long.
    beforeAll(async () => {
        databases = await createTestDatabases({ mongo: true });

        DatabaseManager.use(databases.instances);

        await DatabaseManager.aliceDb.collections.supportTicket.insert(
            createFakeSupportTicket(),
        );
    }, 600_000);

    afterAll(async () => {
        await databases?.[Symbol.asyncDispose]();
    });

    it("finds a whole ticket by its thread channel", async () => {
        await expect(
            service.findByThreadChannel("thread"),
        ).resolves.toMatchObject({
            id: 1,
            authorId: "author",
            title: "Broken",
            status: SupportTicketStatus.open,
        });
    });

    it("resolves null when the channel has no ticket", async () => {
        await expect(service.findByThreadChannel("other")).resolves.toBeNull();
    });
});
