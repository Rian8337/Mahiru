import type { Bot } from "@core/Bot";
import { ResourceDisposer } from "@core/startup/ResourceDisposer";
import { registerDependencies } from "@dependencies/register";
import type { RuntimeInstances } from "@dependencies/RuntimeInstances";
import type { Db } from "mongodb";
import type { Pool } from "mysql2/promise";
import { container, type DependencyContainer } from "tsyringe";
import { testConfig } from "./testConfig";

export interface TestContainerOptions {
    /**
     * Runtime instances to use in place of the placeholder defaults.
     */
    instances?: Partial<RuntimeInstances>;

    /**
     * Called after registration, so tests can replace individual registrations.
     */
    overrides?: (container: DependencyContainer) => void;
}

/**
 * Builds a child of the root container that is registered like the real one,
 * with placeholder runtime instances unless `options.instances` replaces them.
 *
 * The result is disposed when it goes out of scope with `await using`.
 */
export async function createTestContainer(
    options: TestContainerOptions = {},
): Promise<DependencyContainer & AsyncDisposable> {
    const child = container.createChildContainer();

    // A stack that the caller did not supply is the container's, so it is
    // disposed with it.
    const defaultResourceDisposableStack = new AsyncDisposableStack();

    registerDependencies(child, {
        config: testConfig,
        discordClient: {} as Bot,
        aliceDb: {} as Db,
        elainaDb: {} as Db,
        officialDb: {} as Pool,
        resourceDisposableStack: defaultResourceDisposableStack,
        resourceDisposer: new ResourceDisposer(),
        // The process must never exit from a test.
        processExit: () => undefined,
        shutdownTimeoutMs: 10_000,
        ...options.instances,
    });

    options.overrides?.(child);

    return Object.assign(child, {
        [Symbol.asyncDispose]: async () => {
            await child.dispose();
            await defaultResourceDisposableStack.disposeAsync();
        },
    });
}
