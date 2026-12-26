import { makeInjectable } from "./makeInjectable";
import type { MultiToken, SingleToken } from "./tokenTypes";

/**
 * Metadata key holding the token a class is registered under.
 */
export const registrationTokenKey = "registrationToken";

/**
 * Metadata key holding whether a class's token takes many classes.
 */
export const multiRegistrationKey = "multiRegistration";

/**
 * Metadata key, on `globalThis`, holding every class decorated with `Injectable`
 * or `MultiInjectable`.
 */
export const injectableClassesKey = "classes";

type ClassDecoratorOf<T> = (target: new (...args: never[]) => T) => void;

function createInjectable<T>(
    token: SingleToken<T> | MultiToken<T>,
    isMulti: boolean,
): ClassDecoratorOf<T> {
    return (target) => {
        // First, so that a class that fails the check is not listed.
        makeInjectable(target);

        const classes: unknown[] =
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];

        Reflect.defineMetadata(registrationTokenKey, token, target);
        Reflect.defineMetadata(multiRegistrationKey, isMulti, target);
        Reflect.defineMetadata(
            injectableClassesKey,
            [...classes, target],
            globalThis,
        );
    };
}

/**
 * Marks a class as injectable and records the token it is registered under. No
 * other class may use the token.
 *
 * The class is registered later, by `registerDependencies`. It must be
 * assignable to the token's type.
 *
 * @param token The token to register the class under.
 */
export function Injectable<T>(token: SingleToken<T>): ClassDecoratorOf<T> {
    return createInjectable(token, false);
}

/**
 * Marks a class as injectable and records a token it is registered under along
 * with other classes.
 *
 * The class is registered later, by `registerDependencies`. It must be
 * assignable to the token's type.
 *
 * @param token The token to register the class under.
 */
export function MultiInjectable<T>(token: MultiToken<T>): ClassDecoratorOf<T> {
    return createInjectable(token, true);
}
