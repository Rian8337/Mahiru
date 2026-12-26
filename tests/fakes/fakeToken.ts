import type { MultiToken, SingleToken } from "@dependencies/tokenTypes";

/**
 * Creates a new token for one dependency.
 */
export function createFakeSingleToken<T>(name: string): SingleToken<T> {
    return Symbol(name) as SingleToken<T>;
}

/**
 * Creates a new token for many dependencies.
 */
export function createFakeMultiToken<T>(name: string): MultiToken<T> {
    return Symbol(name) as MultiToken<T>;
}
