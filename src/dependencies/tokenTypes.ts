import type { InjectionToken } from "tsyringe";

// Exists only in types. The token types stay intersections with `InjectionToken`
// so that `container.resolve(token)` still infers `T`.
declare const tokenKind: unique symbol;

/**
 * A token that one dependency is registered under, injected with `inject`.
 */
export type SingleToken<T> = InjectionToken<T> & {
    readonly [tokenKind]: "single";
};

/**
 * A token that many dependencies are registered under, injected with `injectAll`.
 */
export type MultiToken<T> = InjectionToken<T> & {
    readonly [tokenKind]: "multi";
};
