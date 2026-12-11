// Reads that do not throw, besides the fake's own properties:
// - Symbols: inspection, `Symbol.toPrimitive`, `Symbol.iterator`,
//   `Symbol.toStringTag`, `Symbol.dispose` and others are probed by the runtime
//   and by Vitest's equality and printing code.
// - `then`: lets a fake pass through `await` and Promise resolution.
// - `constructor`: read by Vitest's equality and pretty-printing code when an
//   assertion on a fake fails. Without it the failure would be a proxy error
//   instead of the assertion error.
// Vitest was checked for `toJSON`, `asymmetricMatch`, `$$typeof` and `nodeType`
// on failing `toBe`, `toEqual`, `toStrictEqual` and `toMatchObject`, and does
// not read them, so they are not allowed.
const allowedProperties: ReadonlySet<string> = new Set(["then", "constructor"]);

/**
 * Wraps a fake so that reading any property it does not define throws.
 *
 * This makes a handler that reads something the fake does not model fail
 * loudly instead of getting `undefined`.
 *
 * @param label The kind of fake, used in the error message.
 * @param target The fake's members.
 * @returns The wrapped fake.
 * @throws When a property that is neither defined nor allowed is read.
 */
export function createStrictProxy<T extends object>(
    label: string,
    target: T,
): T {
    return new Proxy(target, {
        get(object, property, receiver) {
            if (
                typeof property === "symbol" ||
                allowedProperties.has(property) ||
                Object.hasOwn(object, property)
            ) {
                return Reflect.get(object, property, receiver);
            }

            throw new Error(`${label}: unexpected access to "${property}"`);
        },
    });
}
