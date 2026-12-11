import { getContainer, useContainer } from "@dependencies/container";
import type { DependencyContainer } from "tsyringe";
import {
    createTestContainer,
    type TestContainerOptions,
} from "./createTestContainer";

/**
 * A test container that is also the container that code reading
 * `getContainer()` sees, until the scope is disposed.
 */
export interface HandlerScope extends AsyncDisposable {
    /**
     * The test container. Resolve the handler under test and its fakes from it.
     */
    readonly container: DependencyContainer;
}

/**
 * Builds a test container and makes it the current container, so that code
 * that reaches the container through `getContainer()` sees the test's
 * registrations, such as the config.
 *
 * Use it with `await using`. Disposing the scope restores the container that
 * was current when the scope was created, and disposes the test container.
 *
 * The container is only made current once it was built, so a failure to build
 * it leaves the current container unchanged. Resolve from `container` after
 * the scope is bound with `await using`, so that a failed resolve still
 * restores the current container.
 *
 * @param options The same options as `createTestContainer`.
 * @returns The scope.
 */
export async function createHandlerScope(
    options: TestContainerOptions = {},
): Promise<HandlerScope> {
    const previousContainer = getContainer();
    const container = await createTestContainer(options);

    // The swap exists because the state-backed members of the legacy `Config`
    // (and `MessageCreator`, which reads `Config.isDebug`) resolve the config
    // through `getContainer()`, and so would not see the config of the test
    // container otherwise. It is the last step, so
    // nothing that can fail runs while the swap is in effect.
    useContainer(container);

    return {
        container,
        [Symbol.asyncDispose]: async () => {
            useContainer(previousContainer);
            await container[Symbol.asyncDispose]();
        },
    };
}
