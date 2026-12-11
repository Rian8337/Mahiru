import { Bot } from "@core/Bot";
import { DisposeOutcome } from "@core/startup/IResourceDisposer";
import { ResourceDisposer } from "@core/startup/ResourceDisposer";
import { DatabaseManager } from "@database/DatabaseManager";
import { MongoConnections } from "@database/mongo/MongoConnections";
import { createOfficialPool } from "@database/official/OfficialDatabasePool";
import { getContainer } from "@dependencies/container";
import { registerDependencies } from "@dependencies/register";
import { dependencyTokens } from "@dependencies/tokens";
import {
    DroidAPIRequestBuilder,
    OsuAPIRequestBuilder,
} from "@rian8337/osu-base";
import type { IConfigService } from "@services/config/IConfigService";
import { createConfigService } from "@services/config/configServiceFactory";
import type { ILogger } from "@services/logging/ILogger";
import { url } from "inspector";
import type { Db } from "mongodb";
import type { Pool } from "mysql2/promise";
import type { DependencyContainer } from "tsyringe";

/**
 * The open connections to the MongoDB databases, which are closed when disposed.
 */
export type DatabaseConnections = AsyncDisposable & {
    readonly aliceDb: Db;
    readonly elainaDb: Db;
};

/**
 * Where process signals and unhandled rejections come from, which is the
 * process itself by default.
 */
export interface ProcessEventSource {
    /**
     * Calls the listener the first time the signal is received.
     */
    once(signal: "SIGINT" | "SIGTERM", listener: () => void): unknown;

    /**
     * Calls the listener with the reason every time a promise is rejected
     * without anything handling it.
     */
    on(
        event: "unhandledRejection",
        listener: (reason: unknown) => void,
    ): unknown;
}

/**
 * Options for `bootstrap`.
 *
 * Only `logger` is required. The creation functions and `overrides` exist so
 * that tests can run the startup without a database or a Discord connection. A
 * creation function that is `undefined` leaves the real step in place.
 */
export interface BootstrapOptions {
    /**
     * Records why the startup failed, and how disposing the resources went
     * afterwards. It is used even when the failure comes before the container
     * has a logger. The progress of the startup and the shutdown are logged
     * through the container's logger instead.
     */
    logger: ILogger;

    /**
     * The container to register the dependencies into. Defaults to the
     * current container, which is the one that legacy code resolves from.
     */
    container?: DependencyContainer;

    /**
     * How long disposing the resources may take, both after a failed start and
     * on shutdown, before the process exits anyway, in milliseconds. Defaults
     * to 10 seconds.
     */
    timeoutMs?: number;

    /**
     * Ends the process with an exit code. Defaults to `process.exit`.
     */
    exit?: (code: number) => void;

    /**
     * Where process signals and unhandled rejections come from. Defaults to the process.
     */
    processEventSource?: ProcessEventSource;

    /**
     * Called once the dependencies are registered and before anything is
     * resolved, so that tests can replace registrations.
     */
    overrides?: (container: DependencyContainer) => void;

    /**
     * Validates the environment and builds the config. It throws if the
     * environment is invalid.
     */
    createConfig?: () => IConfigService;

    /**
     * Connects to the MongoDB databases.
     */
    connectMongo?: (config: IConfigService) => Promise<DatabaseConnections>;

    /**
     * Creates the pool of the game's database.
     */
    createOfficialPool?: (config: IConfigService) => Pool;

    /**
     * Creates the bot, without logging in.
     */
    createBot?: () => Bot;

    /**
     * Points the legacy database manager at the connections.
     */
    useDatabases?: (connections: DatabaseConnections) => void;
}

/**
 * Starts the bot: it acquires the resources, registers the dependencies, starts
 * the bot, and then listens for `SIGINT` and `SIGTERM` to shut down gracefully.
 * Once the bot has started, it also reports unhandled rejections instead of
 * letting them end the process.
 *
 * This is the only code that creates the runtime instances, because the
 * container cannot resolve what it has not been given yet. Everything after
 * that is resolved from the container.
 *
 * It never rejects. If any step fails, the error is logged, whatever was
 * acquired so far is disposed, and then the process exits with code 1. The
 * exit does not wait for disposing for longer than the timeout.
 *
 * @param options The logger for failures, and optional replacements for the steps that reach outside the process.
 */
export async function bootstrap(options: BootstrapOptions) {
    const {
        logger,
        container = getContainer(),
        timeoutMs = 10_000,
        exit = (code: number) => process.exit(code),
        processEventSource = process,
    } = options;

    const createConfig =
        options.createConfig ??
        (() => createConfigService(process.env, !!url()));

    const connectMongo =
        options.connectMongo ??
        ((config) =>
            MongoConnections.connect(MongoConnections.buildUris(config.env)));

    const createPool =
        options.createOfficialPool ??
        ((config) => createOfficialPool(config.env));

    const createBot = options.createBot ?? (() => new Bot());

    const useDatabases =
        options.useDatabases ??
        ((connections) => DatabaseManager.use(connections));

    const resourceDisposableStack = new AsyncDisposableStack();

    // It exists before the container, so that a failed start can dispose the
    // resources even if registration never happened. The container is given
    // this same instance.
    const resourceDisposer = new ResourceDisposer();

    try {
        const config = createConfig();

        DroidAPIRequestBuilder.setAPIKey(config.env.DROID_API_KEY);
        OsuAPIRequestBuilder.setAPIKey(config.env.OSU_API_KEY);

        // The stack disposes in reverse order, so shutdown goes scheduler
        // (put on the stack when the bot starts), bot, pool, Mongo: what
        // depends on the others is released first. The bot goes down before
        // the databases, so no event handler is left running against a closed
        // connection.
        const connections = resourceDisposableStack.use(
            await connectMongo(config),
        );
        const officialPool = createPool(config);

        resourceDisposableStack.defer(() => officialPool.end());

        const bot = resourceDisposableStack.use(createBot());

        // This is the only place that registers dependencies. The container
        // appends on every registration, so a second call would register each
        // class twice.
        registerDependencies(container, {
            config,
            discordClient: bot,
            aliceDb: connections.aliceDb,
            elainaDb: connections.elainaDb,
            officialDb: officialPool,
            resourceDisposableStack,
            resourceDisposer,
            processExit: exit,
            shutdownTimeoutMs: timeoutMs,
        });

        options.overrides?.(container);

        useDatabases(connections);

        await container.resolve(dependencyTokens.botStarter).start();

        const shutdownHandler = container.resolve(
            dependencyTokens.shutdownHandler,
        );

        processEventSource.once("SIGINT", () =>
            shutdownHandler.handleSignal("SIGINT"),
        );

        processEventSource.once("SIGTERM", () =>
            shutdownHandler.handleSignal("SIGTERM"),
        );

        const unhandledRejectionHandler = container.resolve(
            dependencyTokens.unhandledRejectionHandler,
        );

        // From here on, a stray rejection is reported and the bot keeps
        // running. uncaughtException keeps Node's default of ending the process.
        processEventSource.on("unhandledRejection", (reason) =>
            unhandledRejectionHandler.handleRejection(reason),
        );
    } catch (e) {
        logger.error("Failed to start the bot", e);

        // The process must exit even if releasing a resource hangs, so that a
        // supervisor can restart it.
        const result = await resourceDisposer.disposeWithin(
            resourceDisposableStack,
            timeoutMs,
        );

        if (result.outcome === DisposeOutcome.Failed) {
            logger.error(
                "Failed to dispose resources after a failed start",
                result.error,
            );
        } else if (result.outcome === DisposeOutcome.TimedOut) {
            logger.error(
                "Disposing resources after a failed start did not finish within %d ms",
                timeoutMs,
            );
        }

        exit(1);
    }
}
