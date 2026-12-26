# Typed Injection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a wrong dependency type, or a mix-up of single and multi tokens, fail `pnpm type-check`, and make two classes under one single token stop the bot at startup.

**Architecture:** Tokens become `SingleToken<T>` or `MultiToken<T>`, which differ only in types. Typed `inject`/`injectAll` wrap tsyringe's decorators, and `Injectable`/`MultiInjectable` register classes. A lint rule keeps tsyringe's untyped decorators out.

**Tech Stack:** TypeScript 7.0.2 (`experimentalDecorators`), tsyringe 4.10, Vitest, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-26-typed-injection-design.md`

## Global Constraints

- **Never `git commit`** or touch the git index. Each task ends with a hand-over and a suggested commit message; the user commits.
- Work on branch `refactor/typed-injection`, created from `master`.
- No runtime change except the duplicate check.
- JSDoc is for consumers only; maintainer notes go in `//` comments.
- Test files contain no new casts; casts live only in `tests/fakes/`. No `vi.mock`.
- See each new test fail before implementing.
- Verification for every task: `pnpm type-check`, `pnpm lint` and `pnpm test` pass (baseline: 1,215 tests), then `pnpm format`. Type-check and lint can run at the same time.

## Review Focus

- A constructor's parameters are reordered: each token is still checked against its own parameter (Task 1, `Reordered`).
- Two classes share a single token: startup fails and names both, instead of using the last one (Task 2).
- Two classes share a multi token: both resolve, and the duplicate check stays quiet (Task 2).
- `registerDependencies` runs more than once in a process, as the tests do: the duplicate check does not carry over between calls (Task 2).
- An auto-import brings back tsyringe's `inject` in a migrated folder, where an override replaces the base lint rule (Task 3).

---

### Task 1: Token types and typed `inject`

**Files:**
- Create: `src/dependencies/tokenTypes.ts`, `src/dependencies/inject.ts`
- Create: `tests/fakes/fakeToken.ts`, `tests/unit/dependencies/inject.test.ts`, `tests/unit/dependencies/typedInjection.test-d.ts`
- Modify: `src/dependencies/tokens.ts`, `tests/fakes/index.ts`, `tests/unit/core/interactions/InteractionLoader.test.ts`, `tests/unit/discord/DiscordGateway.test.ts`, `tests/unit/discord/tickets/SupportTicketThreadGateway.test.ts`
- Modify: the 76 files that use `@inject(` or `@injectAll(`

**Interfaces:**
- Produces: `SingleToken<T>`, `MultiToken<T>` from `@dependencies/tokenTypes`
- Produces: `inject<T>(token: SingleToken<T>)`, `injectAll<T>(token: MultiToken<T>)` from `@dependencies/inject`
- Produces: `createFakeSingleToken<T>(name: string): SingleToken<T>`, `createFakeMultiToken<T>(name: string): MultiToken<T>` from `tests/fakes` (each returns a new `Symbol(name)`)

- [ ] **Step 1: Add the token types and fakes**

```ts
declare const tokenKind: unique symbol;

export type SingleToken<T> = InjectionToken<T> & { readonly [tokenKind]: "single" };
export type MultiToken<T> = InjectionToken<T> & { readonly [tokenKind]: "multi" };
```

They must stay intersections with `InjectionToken<T>`, or `container.resolve(token)` no longer infers `T`. Give both consumer JSDoc.

- [ ] **Step 2: Write the type test, `typedInjection.test-d.ts`**

Vitest does not run this file, only `pnpm type-check` reads it. Say so in a comment, with the reason: running it would register its classes globally. Use `interface A { a: string }`, `interface B { b: string }`, and `declare const` tokens `a: SingleToken<A>`, `b: SingleToken<B>`, `many: MultiToken<A>`. Export three classes:

- `Accepted`: `@inject(a) first: A`, `@inject(b) second: B`, `@injectAll(many) all: A[]`. No directives.
- `Reordered`: the same three in the opposite order. No directives.
- `Mismatches`, with a described `// @ts-expect-error` above each parameter but the second:

```ts
// @ts-expect-error: wrong type for the first parameter
@inject(a) readonly first: B,
@inject(b) readonly second: B,
// @ts-expect-error: wrong type for a later parameter
@inject(b) readonly third: A,
// @ts-expect-error: not an array
@injectAll(many) readonly fourth: A,
// @ts-expect-error: multi token
@inject(many) readonly fifth: A,
// @ts-expect-error: single token
@injectAll(a) readonly sixth: A[],
```

- [ ] **Step 3: Write the runtime test, `inject.test.ts`**

"resolves a single and a multi dependency": in a child of tsyringe's root container, register one instance under a fake single token and two under a fake multi token. Resolve a class decorated with tsyringe's `injectable()` that takes both. Expect the single instance by `toBe`, and the two in registration order by `toEqual`.

- [ ] **Step 4: See them fail**

First let `inject.ts` re-export tsyringe's `inject` and `injectAll`. Run `pnpm type-check`.
Expected: "Unused '@ts-expect-error' directive" for all five mismatches.

- [ ] **Step 5: Implement `inject.ts`**

```ts
type Constructor = abstract new (...args: never[]) => unknown;

type CheckedIndex<TValue, TClass extends Constructor, TIndex extends number> =
    [TValue] extends [ConstructorParameters<TClass>[TIndex]]
        ? TIndex
        : {
              error: "Token type is not assignable to parameter type";
              token: TValue;
              parameter: ConstructorParameters<TClass>[TIndex];
          };

type InjectDecorator<TValue> = <TClass extends Constructor, TIndex extends number>(
    target: TClass,
    propertyKey: undefined,
    parameterIndex: TIndex & CheckedIndex<TValue, TClass, TIndex>,
) => void;
```

`inject` returns `InjectDecorator<T>` and `injectAll` returns `InjectDecorator<T[]>`. Both pass the token to tsyringe's decorator. Explain in `//` comments that the compiler supplies the literal index, and that the tuples stop unions from distributing.

- [ ] **Step 6: Type `tokens.ts`**

`ticketPresetProcessor`, `interactionRouter` and `interactionPipelineStep` become `MultiToken`. Every other token becomes `SingleToken`.

- [ ] **Step 7: Switch every usage**

Use a script in the scratchpad: move `inject` and `injectAll` out of each `from "tsyringe"` import into one from `@dependencies/inject`, and leave the other tsyringe imports alone.

Run: `grep -rnE "\binject(All)?\b.*from \"tsyringe\"" src tests`
Expected: only `src/dependencies/inject.ts`. Check imports that span lines too.

- [ ] **Step 8: Fix the tests this affects**

- `InteractionLoader.test.ts`: `poolServiceToken = createFakeSingleToken<PoolService>("PoolService")`.
- Delete "accepts the real client" and its comment from both gateway tests, with the imports that become unused.

- [ ] **Step 9: Verify**

Run the global verification.
Expected: no type or lint errors, 1,214 tests pass (two deleted, one added).

- [ ] **Step 10: Hand over**

Suggested message: `Check injected types against their tokens`

---

### Task 2: `Injectable` and `MultiInjectable`

**Files:**
- Modify: `src/dependencies/decorator.ts`, `src/dependencies/register.ts`
- Modify: the 9 steps in `src/core/interactions/pipeline/steps/`, the 5 routers in `src/core/interactions/routers/`, `src/discord/tickets/presets/AccountRebindPresetProcessor.ts`
- Modify: the comment in `src/core/interactions/routers/IInteractionRouter.ts`
- Test: `tests/unit/dependencies/register.test.ts`, `tests/unit/dependencies/typedInjection.test-d.ts`

**Interfaces:**
- Consumes: the token types and fakes from Task 1
- Produces: `Injectable<T>(token: SingleToken<T>)` and `MultiInjectable<T>(token: MultiToken<T>)`, both returning `(target: new (...args: never[]) => T) => void`
- Produces: `multiRegistrationKey`, the metadata key of a boolean on each class

- [ ] **Step 1: Extend the type test**

Four exported classes, each with a described `// @ts-expect-error` above its decorator:

- `@Injectable(a)` on a class that implements only `B`
- `@MultiInjectable(many)` on a class that implements only `B`
- `@Injectable(many)` on a class that implements `A`
- `@MultiInjectable(a)` on a class that implements `A`

- [ ] **Step 2: Write the registration tests in `register.test.ts`**

- "throws for two classes under one single token": classes `First` and `Second` under one fake single token. `registerDependencies` throws `/First and Second/`.
- "registers two classes under one multi token": `child.resolveAll(token)` gives an instance of each, in order. Call `registerDependencies` on a second child container too, and expect no error.

Change the existing "registers an injectable class under its token" to use `createFakeSingleToken`.

- [ ] **Step 3: See them fail**

Add `MultiInjectable` as an alias of the current `Injectable`. Run `pnpm type-check` and `pnpm vitest run tests/unit/dependencies`.
Expected: four unused directives, and the single-token test fails because nothing is thrown. The multi-token test already passes; it guards against a check that is too strict.

- [ ] **Step 4: Implement**

- `decorator.ts`: both decorators share one private function that records the token, the `multiRegistrationKey` value and the class, then applies tsyringe's `injectable()`.
- `register.ts`: in the class loop, keep a `Map` from single token to class name, local to the call. On a repeat, throw `Classes ${first} and ${second} are both registered under the single token ${String(token)}`.

- [ ] **Step 5: Switch the 15 multi classes to `MultiInjectable`**

`pnpm type-check` lists any that are missed. Update the comment in `IInteractionRouter.ts` to match.

- [ ] **Step 6: Verify**

Run the global verification.
Expected: 1,216 tests pass.

- [ ] **Step 7: Hand over**

Suggested message: `Separate single and multi registrations`

---

### Task 3: Lint ban

**Files:**
- Modify: `.oxlintrc.json`

- [ ] **Step 1: Create the failing imports**

Create `src/services/lintProbe.ts`, `src/utils/lintProbe.ts` and `tests/unit/lintProbe.ts`, each with:

```ts
import { inject, injectAll, injectable } from "tsyringe";
export const probe = [inject, injectAll, injectable];
```

Run: `pnpm lint --quiet`
Expected: no errors, which is the gap.

- [ ] **Step 2: Add the ban**

```json
{
    "name": "tsyringe",
    "importNames": ["inject", "injectAll"],
    "message": "Import it from @dependencies/inject, which checks the token's type."
}
```

Add it in two places: a new `eslint/no-restricted-imports` error in the base `rules`, and the `paths` of the existing override for migrated folders, which replaces the base rule there. Add an override that turns the rule off for `src/dependencies/inject.ts`. Say why it is in two places in a comment.

- [ ] **Step 3: See it fail, then clean up**

Run: `pnpm lint --quiet`
Expected: six errors, for `inject` and `injectAll` in each probe file, and none for `injectable`.

Delete the three probe files and run it again. Expected: no errors.

- [ ] **Step 4: Verify the whole branch**

Run the global verification and `pnpm build`.
Expected: 1,216 tests pass, the build succeeds, and `git status` shows no probe files.

- [ ] **Step 5: Hand over**

Suggested message: `Ban tsyringe's untyped inject decorators`. Suggest a quick smoke test: start the bot, then run one slash command and press one ticket button.
