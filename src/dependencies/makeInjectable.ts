import { injectable } from "tsyringe";

// The metadata key under which tsyringe keeps the token of each decorated
// parameter, by index. tsyringe does not export it. If it ever changes, every
// class with parameters fails here at once.
const injectionTokensKey = "injectionTokens";

/**
 * Lets a container construct a class, after checking that all of its constructor
 * parameters are injected.
 *
 * Parameters from the first one with a default value onwards may be left out,
 * unless an injected one follows them.
 *
 * @param target The class.
 * @throws If a parameter has no `@inject` or `@injectAll`.
 */
export function makeInjectable(target: new (...args: never[]) => unknown) {
    const tokens: Record<number, unknown> =
        Reflect.getOwnMetadata(injectionTokensKey, target) ?? {};

    // `length` stops at the first parameter with a default value.
    const parameterCount = Math.max(
        target.length,
        ...Object.keys(tokens).map((index) => Number(index) + 1),
    );

    // Without this, tsyringe passes `undefined` for a parameter that has no
    // token, as long as another one has.
    for (let i = 0; i < parameterCount; ++i) {
        if (!(i in tokens)) {
            throw new Error(
                `Parameter ${i + 1} of ${target.name} has no @inject or @injectAll`,
            );
        }
    }

    injectable()(target);
}
