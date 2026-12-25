import { DatabaseManager } from "@database/DatabaseManager";
import { LegacySupportTicketService } from "@services/tickets/LegacySupportTicketService";
import type { DatabaseSupportTicket } from "@structures/database/aliceDb/DatabaseSupportTicket";
import {
    createFakeSupportTicket,
    createFakeSupportTicketRepository,
    createFakeTicketMoveTarget,
} from "@test/fakes";
import { createTestDatabases } from "@test/setup/createTestDatabases";
import { Manager } from "@utils/base/Manager";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("LegacySupportTicketService", () => {
    // The first run downloads the `mongod` binary, so starting can take long.
    const startTimeout = 600_000;

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it(
        "moves only the ticket of its author when another author has the same number",
        async () => {
            await using databases = await createTestDatabases({ mongo: true });
            const { bot, forum } = createFakeTicketMoveTarget();

            DatabaseManager.use(databases.instances);
            Manager.init(bot);
            vi.spyOn(MessageCreator, "createWarn").mockReturnValue("moved");

            const tickets =
                databases.instances.aliceDb.collection<DatabaseSupportTicket>(
                    "supportticket",
                );
            const ticket = createFakeSupportTicket({
                authorId: "mover",
                threadChannelId: "moverThread",
            });

            // The other author's ticket comes first, so that a filter on the
            // number alone finds it.
            await tickets.insertMany([
                createFakeSupportTicket({
                    authorId: "other",
                    threadChannelId: "otherThread",
                }),
                ticket,
            ]);

            await new LegacySupportTicketService(
                createFakeSupportTicketRepository(),
            ).move(ticket, forum, "en");

            await expect(
                tickets.findOne({ authorId: "other" }),
            ).resolves.toMatchObject({
                guildChannelId: "channel",
                threadChannelId: "otherThread",
                controlPanelMessageId: "panel",
            });
            await expect(
                tickets.findOne({ authorId: "mover" }),
            ).resolves.toMatchObject({
                guildChannelId: "forum",
                threadChannelId: "newThread",
                controlPanelMessageId: "newThread",
            });
        },
        startTimeout,
    );
});
