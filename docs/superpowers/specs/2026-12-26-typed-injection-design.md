# Typed injection — design

Date: 2026-12-26
Status: Approved (2026-12-26)

## Intent

`dependencyTokens` gives every token a type, but tsyringe's decorators and our own `Injectable`
throw that type away. A class can be registered under the wrong token, or a parameter can take the
wrong dependency, and `pnpm type-check` stays green. Make those mistakes fail type-check.

## Goals

- `@inject` and `@injectAll` compare the token's type with the parameter's type.
- Registering a class compares the token's type with the class (user decision).
- Registering says whether the token is single or multi, as injecting does (user decision). Two
  classes under one single token stop the bot at startup. Today the last one silently wins.
- A token says whether it holds one registration or many, so that `@inject` rejects a token meant
  for `@injectAll`, and the reverse. Today `@inject` on such a token compiles and resolves only the
  last registration.
- Every usage in `src` and `tests` goes through the typed decorators.

## Non-goals

- Any runtime change other than the duplicate check. The decorators call tsyringe's with the same
  arguments.
- Checking at compile time that a token is registered at all. The existing "registers every
  dependency token" test covers that.
- The handler decorators in `src/core/interactions/decorators.ts`.
- The moderation managers. They come next.

## Constraints

- tsyringe already checks `registerInstance`, `registerSingleton`, `register` and `resolve`
  against the token's type. The new token types must keep that working.
- Classes with a `private` or `protected` constructor are rejected by the typed `inject`. No
  injected class has one.
- A token or parameter typed `any` still passes.

## Approaches

1. **Typed wrappers (chosen).** One generic check, applied to every usage by the compiler.
2. **More `expectTypeOf<X>().toExtend<Y>()` tests.** No new code in `src`, but they only cover the
   interfaces someone remembers to test.

For registering classes:

1. **Split `Injectable` into a single and a multi decorator (chosen).** Mirrors `inject` and
   `injectAll`, and each class still names its own token.
2. **Remove `Injectable` for tsyringe's `singleton(token)`.** It registers into tsyringe's global
   container, but the tests register into containers of their own.
3. **Remove `Injectable` for an explicit list in `register.ts`.** tsyringe checks the types there,
   but every new class needs a second edit far from the class, and duplicates still pass.

## Design

### Token types: `src/dependencies/tokenTypes.ts`

`SingleToken<T>` and `MultiToken<T>` are both `InjectionToken<T>` intersected with a type-only
brand. In `tokens.ts`, `ticketPresetProcessor`, `interactionRouter` and `interactionPipelineStep`
become `MultiToken`, and every other token becomes `SingleToken`.

### Decorators

- `src/dependencies/inject.ts` exports `inject(token: SingleToken<T>)` and
  `injectAll(token: MultiToken<T>)`. TypeScript passes a parameter decorator the class and the
  literal parameter index, so the wrapper looks up `ConstructorParameters<Class>[Index]` and
  requires `T` (or `T[]`) to be assignable to it. A mismatch names both types in the error.
- `decorator.ts` replaces the current `Injectable` with `Injectable(token: SingleToken<T>)` and
  `MultiInjectable(token: MultiToken<T>)`. Both only accept `new (...args: never[]) => T`, and
  record whether the class is a multi registration.
- The global list of decorated classes stays. It is only the list of what to register, and holds
  every class once whatever its token.
- `registerDependencies` throws when two classes share a single token, and names both classes and
  the token.

### Usages

- The 76 files that use `@inject` or `@injectAll` import them from `@dependencies/inject`.
- The 9 pipeline steps, 5 routers and `AccountRebindPresetProcessor` use `MultiInjectable`. The
  comment in `IInteractionRouter.ts` that tells authors to use `@Injectable` is updated too.
- `poolServiceToken` in `InteractionLoader.test.ts` and `token` in `register.test.ts` are typed as
  `SingleToken`.
- The two `expectTypeOf<Bot>().toExtend<GatewayClient>()` tests are deleted. The typed `inject`
  reports the same mismatch at the gateway's constructor.

### Lint

`eslint/no-restricted-imports` bans `inject` and `injectAll` from `tsyringe`, except in
`src/dependencies/inject.ts`. The ban goes in the base rules and in the existing override for
migrated folders, because an override's settings replace the base rule's.

## Testing

- A type test holds one `@ts-expect-error` per kind of mismatch: wrong parameter, wrong later
  parameter, single token with `injectAll`, multi token with `inject`, wrong class for each
  registration decorator, and each of those with the other kind of token. Type-check fails if a
  check stops working. A class with its parameters reordered is accepted.
- `registerDependencies` throws for two classes under one single token, and accepts two under one
  multi token.
- A runtime test resolves a class through both wrappers.
- `pnpm type-check`, `pnpm lint`, `pnpm test` and `pnpm build` pass.
- The lint ban is seen failing on a deliberate import, both in a migrated folder and outside one.

## Evidence

Probed on a scratch copy with TypeScript 7.0.2, with every part of the design
in place. All 253 `@inject`/`@injectAll` usages and all 52 classes registered in `src` were checked,
and none is mismatched. Type-check passes, and so do the 1,215 existing tests and one for the
duplicate check. The build was only run with the typed `inject` and `injectAll`. The lint ban was
then tried as well: it fires in migrated folders, elsewhere in `src` and in tests.

## Left to the builder

- Names and wording of the types and the error message.
- Whether the token types live in their own file or in `tokens.ts`.

## Added after the final review

Approved by the user on 2026-12-26. Both are checked at runtime, because types cannot see them.

- `makeInjectable`, which `Injectable`, `MultiInjectable` and the handler decorators share, throws
  when a constructor parameter has no `@inject` or `@injectAll`. Before, tsyringe passed
  `undefined` if another parameter had one.
- `registerDependencies` throws for a class under a token that it fills itself: the runtime
  instances and the `legacyCommandSettingsState` alias. Before, one silently replaced the other.
