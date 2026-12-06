import { Bot } from "@core/Bot";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeLogger } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("EventLoader", () => {
    let eventsPath: string;
    let bot: Bot;
    let logger: ReturnType<typeof createFakeLogger>;
    let container: Awaited<ReturnType<typeof createTestContainer>>;

    beforeEach(async () => {
        eventsPath = await mkdtemp(join(tmpdir(), "mahiru-events-"));
        bot = new Bot();
        logger = createFakeLogger();

        container = await createTestContainer({
            instances: { discordClient: bot },
            overrides: (child) => {
                child.registerInstance(dependencyTokens.logger, logger);
            },
        });
    });

    afterEach(async () => {
        await container[Symbol.asyncDispose]();
        await bot.destroy();
        await rm(eventsPath, { recursive: true, force: true });
    });

    async function writeEvent(
        event: string,
        utilities: readonly string[] = [],
    ) {
        const directory = join(eventsPath, event);

        await mkdir(join(directory, "utils"), { recursive: true });

        await writeFile(
            join(directory, `${event}.js`),
            `exports.run = async (client, ...args) => { globalThis.eventLoaderCalls.push([client, ...args]); };`,
        );

        for (const utility of utilities) {
            await writeFile(
                join(directory, "utils", `${utility}.js`),
                `exports.config = { toggleable: true }; exports.run = async () => {};`,
            );
        }
    }

    it("listens to each event with the bot as the first argument", async () => {
        const calls: unknown[][] = [];

        Reflect.set(globalThis, "eventLoaderCalls", calls);

        try {
            await writeEvent("messageCreate");
            await container
                .resolve(dependencyTokens.eventLoader)
                .load(eventsPath);

            const listeners = bot.listeners("messageCreate");

            expect(listeners).toHaveLength(1);

            await listeners[0]!("first", "second");

            expect(calls).toEqual([[bot, "first", "second"]]);
        } finally {
            Reflect.deleteProperty(globalThis, "eventLoaderCalls");
        }
    });

    it("collects the utilities of an event by name", async () => {
        await writeEvent("ready", ["activity", "avatar"]);
        await container.resolve(dependencyTokens.eventLoader).load(eventsPath);

        expect([...bot.eventUtilities.get("ready")!.keys()].sort()).toEqual([
            "activity",
            "avatar",
        ]);
    });

    it("does not list an event without utilities as toggleable", async () => {
        await writeEvent("error");
        await container.resolve(dependencyTokens.eventLoader).load(eventsPath);

        expect(bot.eventUtilities.has("error")).toBe(false);
    });

    it("logs each event utility as it is loaded", async () => {
        await writeEvent("ready", ["activity", "avatar"]);
        await container.resolve(dependencyTokens.eventLoader).load(eventsPath);

        expect(logger.info).toHaveBeenCalledWith(
            "Loading events and event utilities",
        );

        expect(logger.success).toHaveBeenCalledWith(
            "%d.%d. %s :: %s event utility loaded",
            1,
            1,
            "ready",
            expect.any(String),
        );

        expect(logger.success).toHaveBeenCalledTimes(2);
    });
});
