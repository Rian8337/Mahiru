import {
    inject as tsyringeInject,
    injectAll as tsyringeInjectAll,
} from "tsyringe";
import type { MultiToken, SingleToken } from "./tokenTypes";

type Constructor = abstract new (...args: never[]) => unknown;

// Resolves to the index itself when the token's type fits the parameter, and
// otherwise to a type that no index satisfies and that names both types. The
// tuples stop unions from distributing.
type CheckedIndex<TValue, TClass extends Constructor, TIndex extends number> = [
    TValue,
] extends [ConstructorParameters<TClass>[TIndex]]
    ? TIndex
    : {
          error: "Token type is not assignable to parameter type";
          token: TValue;
          parameter: ConstructorParameters<TClass>[TIndex];
      };

// The compiler passes the parameter's literal index, which infers `TIndex`.
type InjectDecorator<TValue> = <
    TClass extends Constructor,
    TIndex extends number,
>(
    target: TClass,
    propertyKey: undefined,
    parameterIndex: TIndex & CheckedIndex<TValue, TClass, TIndex>,
) => void;

/**
 * Injects the dependency registered under a token into a constructor parameter.
 *
 * The parameter's type must accept the token's type.
 *
 * @param token The token of the dependency.
 */
export function inject<T>(token: SingleToken<T>): InjectDecorator<T> {
    return tsyringeInject(token);
}

/**
 * Injects every dependency registered under a token into a constructor
 * parameter.
 *
 * The parameter's type must accept an array of the token's type.
 *
 * @param token The token of the dependencies.
 */
export function injectAll<T>(token: MultiToken<T>): InjectDecorator<T[]> {
    return tsyringeInjectAll(token);
}
