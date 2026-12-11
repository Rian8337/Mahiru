import { Bot } from "@core/Bot";
import { bootstrap, type BootstrapOptions } from "@core/bootstrap";
import { pipelineStepOrder } from "@core/interactions/pipeline/pipelineStepOrder";
import type { IBotStarter } from "@core/startup/IBotStarter";
import { ResourceDisposer } from "@core/startup/ResourceDisposer";
import { dependencyTokens } from "@dependencies/tokens";
import { Scheduler } from "@services/scheduling/Scheduler";
import { createFakeDiscordGateway, createFakeLogger } from "@test/fakes";
import { testConfig } from "@test/setup/testConfig";
import { MongoClient } from "mongodb";
import { createPool } from "mysql2/promise";
import { container as rootContainer, type DependencyContainer } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("bootstrap", () => {
    let events: string[];
    let container: DependencyContainer;
    let bot: Bot;
    let pool: ReturnType<typeof createPool>;
    let mongoClient: MongoClient;
    let connections: Awaited<
        ReturnType<NonNullable<BootstrapOptions["connectMongo"]>>
    >;
    let botStarter: IBotStarter;
    let logger: ReturnType<typeof createFakeLogger>;
    let exit: ReturnType<typeof vi.fn<(code: number) => void>>;
    let signalListeners: Map<string, () => void>;
    let rejectionListeners: ((reason: unknown) => void)[];
    let gateway: ReturnType<typeof createFakeDiscordGateway>;
    let options: BootstrapOptions;

    beforeEach(() => {
        events = [];
        container = rootContainer.createChildContainer();
        bot = new Bot();
        pool = createPool({ host: "localhost" });
        mongoClient = new MongoClient("mongodb://localhost:27017");

        connections = {
            aliceDb: mongoClient.db("AliceDB"),
            elainaDb: mongoClient.db("ElainaDB"),
            [Symbol.asyncDispose]: async () => {
                events.push("mongo.dispose");
            },
        };

        vi.spyOn(pool, "end").mockImplementation(async () => {
            events.push("pool.end");
        });

        vi.spyOn(bot, "destroy").mockImplementation(async () => {
            events.push("bot.destroy");
        });

        vi.spyOn(Scheduler.prototype, Symbol.dispose).mockImplementation(() => {
            events.push("scheduler.dispose");
        });

        // Like the real starter, it puts the scheduler on the resources.
        botStarter = {
            start: vi.fn(async () => {
                events.push("botStarter.start");

                container
                    .resolve(dependencyTokens.resourceDisposableStack)
                    .use(container.resolve(dependencyTokens.scheduler));
            }),
        };

        logger = createFakeLogger();

        exit = vi.fn((code: number) => {
            events.push(`exit:${code}`);
        });

        signalListeners = new Map();
        rejectionListeners = [];
        gateway = createFakeDiscordGateway();

        options = {
            logger,
            container,
            exit,
            processEventSource: {
                once: (signal, listener) => {
                    signalListeners.set(signal, listener);
                },
                on: (_event, listener) => {
                    rejectionListeners.push(listener);
                },
            },
            // Replaces the real starter, which would log in to Discord.
            overrides: (child) => {
                child.registerInstance(dependencyTokens.botStarter, botStarter);
                child.registerInstance(
                    dependencyTokens.discordGateway,
                    gateway,
                );
            },
            createConfig: vi.fn(() => {
                events.push("createConfig");

                return testConfig;
            }),
            connectMongo: vi.fn(async () => {
                events.push("connectMongo");

                return connections;
            }),
            createOfficialPool: vi.fn(() => {
                events.push("createOfficialPool");

                return pool;
            }),
            createBot: vi.fn(() => {
                events.push("createBot");

                return bot;
            }),
            useDatabases: vi.fn(() => {
                events.push("useDatabases");
            }),
        };
    });

    afterEach(async () => {
        await container.dispose();
        await bot.destroy().catch(() => undefined);
        await mongoClient.close();
    });

    function runBootstrap() {
        return bootstrap(options);
    }

    it("acquires the resources, then starts the bot", async () => {
        await runBootstrap();

        expect(events).toEqual([
            "createConfig",
            "connectMongo",
            "createOfficialPool",
            "createBot",
            "useDatabases",
            "botStarter.start",
        ]);

        expect(exit).not.toHaveBeenCalled();
    });

    it("registers every dependency exactly once", async () => {
        await runBootstrap();

        // A second registration would add each step a second time, which the
        // dispatcher refuses.
        expect(
            container.resolveAll(dependencyTokens.interactionPipelineStep),
        ).toHaveLength(pipelineStepOrder.length);

        expect(container.resolve(dependencyTokens.config)).toBe(testConfig);
        expect(container.resolve(dependencyTokens.discordClient)).toBe(bot);
        expect(container.resolve(dependencyTokens.aliceDb)).toBe(
            connections.aliceDb,
        );
        expect(container.resolve(dependencyTokens.elainaDb)).toBe(
            connections.elainaDb,
        );
        expect(container.resolve(dependencyTokens.officialDb)).toBe(pool);
    });

    it("registers the container and the shutdown values", async () => {
        options.timeoutMs = 1_234;

        await runBootstrap();

        expect(container.resolve(dependencyTokens.dependencyContainer)).toBe(
            container,
        );
        expect(container.resolve(dependencyTokens.processExit)).toBe(exit);
        expect(container.resolve(dependencyTokens.shutdownTimeoutMs)).toBe(
            1_234,
        );
        expect(
            container.resolve(dependencyTokens.resourceDisposableStack),
        ).toBeInstanceOf(AsyncDisposableStack);
        expect(
            container.resolve(dependencyTokens.resourceDisposer),
        ).toBeInstanceOf(ResourceDisposer);
    });

    it("hands the connections to the legacy database manager", async () => {
        await runBootstrap();

        expect(options.useDatabases).toHaveBeenCalledExactlyOnceWith(
            connections,
        );
    });

    it("uses the default for an override that is undefined", async () => {
        options.createBot = undefined;

        await runBootstrap();

        const created = container.resolve(dependencyTokens.discordClient);

        expect(created).not.toBe(bot);
        expect(created).toBeInstanceOf(Bot);

        signalListeners.get("SIGINT")!();

        await vi.waitFor(() => expect(exit).toHaveBeenCalled());
    });

    it("listens for SIGINT and SIGTERM after the bot has started", async () => {
        await runBootstrap();

        expect([...signalListeners.keys()].sort()).toEqual([
            "SIGINT",
            "SIGTERM",
        ]);
    });

    it("reports unhandled rejections after the bot has started, and keeps running", async () => {
        await runBootstrap();

        expect(rejectionListeners).toHaveLength(1);

        const error = new Error("a");

        rejectionListeners[0]!(error);
        rejectionListeners[0]!("b");

        expect(gateway.reportError).toHaveBeenNthCalledWith(1, error);
        expect(gateway.reportError).toHaveBeenNthCalledWith(2, "b");
        expect(exit).not.toHaveBeenCalled();
    });

    describe("on a signal", () => {
        it("disposes the scheduler, the bot, the pool and Mongo, in that order, then exits 0", async () => {
            await runBootstrap();

            events.length = 0;

            signalListeners.get("SIGINT")!();

            await vi.waitFor(() => expect(exit).toHaveBeenCalled());

            expect(events).toEqual([
                "scheduler.dispose",
                "bot.destroy",
                "pool.end",
                "mongo.dispose",
                "exit:0",
            ]);
        });

        it("shuts down once, however many signals arrive", async () => {
            await runBootstrap();

            signalListeners.get("SIGINT")!();
            signalListeners.get("SIGTERM")!();

            await vi.waitFor(() => expect(exit).toHaveBeenCalled());

            expect(exit).toHaveBeenCalledExactlyOnceWith(0);
            expect(bot.destroy).toHaveBeenCalledTimes(1);
        });
    });

    describe("when a step fails", () => {
        const startupError = new Error("boom");

        it("disposes what was acquired, then exits 1 and logs the error", async () => {
            vi.mocked(botStarter.start).mockRejectedValue(startupError);

            await runBootstrap();

            expect(logger.error).toHaveBeenCalledWith(
                expect.any(String),
                startupError,
            );

            expect(events.slice(-4)).toEqual([
                "bot.destroy",
                "pool.end",
                "mongo.dispose",
                "exit:1",
            ]);

            expect(signalListeners.size).toBe(0);
            expect(rejectionListeners).toHaveLength(0);
        });

        it("disposes the scheduler too when the starter fails after putting it on the resources", async () => {
            vi.mocked(botStarter.start).mockImplementation(async () => {
                container
                    .resolve(dependencyTokens.resourceDisposableStack)
                    .use(container.resolve(dependencyTokens.scheduler));

                throw startupError;
            });

            await runBootstrap();

            expect(events.slice(-5)).toEqual([
                "scheduler.dispose",
                "bot.destroy",
                "pool.end",
                "mongo.dispose",
                "exit:1",
            ]);
        });

        it("exits 1 without disposing anything when the config is invalid", async () => {
            vi.mocked(options.createConfig!).mockImplementation(() => {
                throw startupError;
            });

            await runBootstrap();

            expect(logger.error).toHaveBeenCalledWith(
                expect.any(String),
                startupError,
            );
            expect(events).toEqual(["exit:1"]);
            expect(options.connectMongo).not.toHaveBeenCalled();
        });

        it("exits 1 when Mongo cannot be reached, before anything is registered", async () => {
            vi.mocked(options.connectMongo!).mockRejectedValue(startupError);

            await runBootstrap();

            expect(events).toEqual(["createConfig", "exit:1"]);
            expect(container.isRegistered(dependencyTokens.config)).toBe(false);
        });

        it("closes Mongo and the pool when the bot cannot be created", async () => {
            vi.mocked(options.createBot!).mockImplementation(() => {
                throw startupError;
            });

            await runBootstrap();

            expect(events.slice(-3)).toEqual([
                "pool.end",
                "mongo.dispose",
                "exit:1",
            ]);
        });

        describe("when disposing hangs", () => {
            beforeEach(() => {
                vi.useFakeTimers();
            });

            afterEach(() => {
                vi.useRealTimers();

                // The outer cleanup destroys the bot too, and must not hang.
                vi.mocked(bot.destroy).mockResolvedValue();
            });

            it("exits 1 once, after the timeout, and logs it", async () => {
                vi.mocked(botStarter.start).mockRejectedValue(startupError);
                vi.mocked(bot.destroy).mockImplementation(
                    () => new Promise<void>(() => undefined),
                );

                const pending = runBootstrap();

                await vi.advanceTimersByTimeAsync(9_999);

                expect(exit).not.toHaveBeenCalled();

                await vi.advanceTimersByTimeAsync(1);
                await pending;

                expect(exit).toHaveBeenCalledExactlyOnceWith(1);

                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining("did not finish within"),
                    10_000,
                );
            });

            it("uses the given timeout", async () => {
                vi.mocked(botStarter.start).mockRejectedValue(startupError);
                vi.mocked(pool.end).mockImplementation(
                    () => new Promise<void>(() => undefined),
                );

                options.timeoutMs = 50;

                const pending = runBootstrap();

                await vi.advanceTimersByTimeAsync(50);
                await pending;

                expect(exit).toHaveBeenCalledExactlyOnceWith(1);
            });

            it("clears the timer after a clean dispose", async () => {
                vi.mocked(botStarter.start).mockRejectedValue(startupError);

                await runBootstrap();

                expect(exit).toHaveBeenCalledExactlyOnceWith(1);
                expect(vi.getTimerCount()).toBe(0);
            });
        });

        it("still exits 1 and logs when disposing fails too", async () => {
            const disposeError = new Error("close failed");

            vi.mocked(botStarter.start).mockRejectedValue(startupError);
            vi.mocked(bot.destroy).mockRejectedValue(disposeError);

            await runBootstrap();

            expect(logger.error).toHaveBeenCalledWith(
                expect.any(String),
                startupError,
            );
            expect(logger.error).toHaveBeenCalledWith(
                expect.any(String),
                disposeError,
            );
            expect(events.at(-1)).toBe("exit:1");
            expect(events).toContain("mongo.dispose");
        });
    });
});
