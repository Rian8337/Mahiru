import { container, type DependencyContainer } from "tsyringe";

let currentContainer = container;

/**
 * Gets the container that dependencies are resolved from.
 *
 * This is tsyringe's root container unless `useContainer` replaced it.
 */
export function getContainer(): DependencyContainer {
    return currentContainer;
}

/**
 * Replaces the container returned by `getContainer`.
 *
 * @param newContainer The container to use from now on.
 */
export function useContainer(newContainer: DependencyContainer) {
    currentContainer = newContainer;
}
