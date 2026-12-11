import { injectable, type InjectionToken } from "tsyringe";

/**
 * Metadata key holding the token a class is registered under.
 */
export const registrationTokenKey = "registrationToken";

/**
 * Metadata key, on `globalThis`, holding every class decorated with `Injectable`.
 */
export const injectableClassesKey = "classes";

/**
 * Marks a class as injectable and records the token it is registered under.
 *
 * The class is registered later, by `registerDependencies`.
 *
 * @param token The token to register the class under.
 */
export function Injectable<T>(token: InjectionToken<T>): ClassDecorator {
    return (target) => {
        const classes: unknown[] =
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];

        Reflect.defineMetadata(registrationTokenKey, token, target);
        Reflect.defineMetadata(
            injectableClassesKey,
            [...classes, target],
            globalThis,
        );

        injectable()(target as never);
    };
}
