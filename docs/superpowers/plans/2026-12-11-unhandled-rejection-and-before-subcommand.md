# Unhandled Rejections and `beforeSubcommand` Context Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Report unhandled promise rejections and keep the bot running, and pass `InteractionHandlerContext` to `beforeSubcommand` hooks.

**Architecture:** An injectable `UnhandledRejectionHandler` reports through `IDiscordGateway.reportError` and falls back to `ILogger.error`. `bootstrap` installs it on a widened, injectable-for-tests `ProcessEventSource` after the bot starts. `ChatInputRouter.runChain` passes the whole context to the hooks.

**Tech Stack:** TypeScript, tsyringe, vitest, oxlint, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-11-unhandled-rejection-and-before-subcommand-design.md`

## Global Constraints

- Every constructor parameter gets an explicit `@inject(token)`; public methods belong on interfaces.
- No `getContainer()` in new code (lint override in `.oxlintrc.json` covers `src/core/startup/**` and `src/core/interactions/**` already).
- JSDoc is consumer-facing only; maintainer notes go in `//` comments. Interface JSDoc never describes the implementation.
- Test files contain no casts; casts only inside fakes. Use `.toBeUndefined()`.
- Fakes live in `tests/fakes/fake*.ts`, named `createFake*`, with JSDoc, exported from `tests/fakes/index.ts`.
- Watch every new test fail before implementing.
- Never touch the git index (`add`, `rm --cached`, `stash`, `reset`, `checkout`). Never commit: hand over with a suggested commit message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks after each task: `pnpm type-check`, `pnpm lint`, `pnpm test <path>`; `pnpm format` on touched files.

## Review Focus

- A rejection reason that is not an `Error` (string, `undefined`): reported as-is to the gateway, which already wraps non-`Error` values. Test in Task 2.
- The gateway throwing (client destroyed during shutdown): logged with both errors, nothing thrown. Test in Task 2.
- The logger itself throwing in the fallback: still nothing escapes `handleRejection`. Test in Task 2.
- A failed startup: no rejection listener is installed. Test in Task 3.
- Several rejections in a row: each is reported (no once-only behaviour). Test in Task 3.

---

### Task 1: `beforeSubcommand` receives the handler context

**Files:**
- Modify: `src/core/interactions/handlers.ts` (both `beforeSubcommand` declarations, ~lines 50–85)
- Modify: `src/core/interactions/routers/ChatInputRouter.ts:582,597`
- Test: `tests/unit/core/interactions/routers/ChatInputRouter.test.ts`, `tests/unit/core/interactions/decorators.test.ts`

**Interfaces:**
- Produces: `beforeSubcommand?(context: InteractionHandlerContext<ChatInputCommandInteraction>): Promise<boolean>` on `IChatInputInteractionHandler` and `ISubcommandGroupInteractionHandler`.

- [ ] **Step 1: Write the failing tests**

In `ChatInputRouter.test.ts`, inside the `resolve` describe next to "runs a subcommand with its interaction and the language", add:

```ts
it("passes the context to the command's and the group's beforeSubcommand", async () => {
    // Register a tree whose command and group hooks are vi.fn(async () => true)
    // (use the existing createChatInputHandler / addSubcommand helpers, or a
    // group handler factory from handlerFactories.ts).
    const interaction = createFakeChatInput({
        commandName: "pool",
        group: "leaderboard",
        subcommand: "view",
    });

    await router.resolve(interaction)?.run(createFakeHandlerContext(interaction, "id"));

    expect(commandHook).toHaveBeenCalledExactlyOnceWith({ interaction, language: "id" });
    expect(groupHook).toHaveBeenCalledExactlyOnceWith({ interaction, language: "id" });
});
```

In `decorators.test.ts`, change "types the subcommand group hook parameter" to expect `InteractionHandlerContext<ChatInputCommandInteraction>`, and add the same type test for `IChatInputInteractionHandler["beforeSubcommand"]`. Update the sample handlers' `beforeSubcommand` parameters (lines ~74 and ~104) to `_context: InteractionHandlerContext<ChatInputCommandInteraction>`.

- [ ] **Step 2: Run the tests and watch them fail**

Run: `pnpm test tests/unit/core/interactions/routers/ChatInputRouter.test.ts tests/unit/core/interactions/decorators.test.ts`
Expected: the new router test fails (hooks called with the interaction, not the context); `pnpm type-check` reports the type test mismatch.

- [ ] **Step 3: Change the signatures and `runChain`**

Update both declarations in `handlers.ts` and their JSDoc (`@param context The interaction that executes the subcommand and its surrounding context.`, matching `run`). In `runChain`, call `beforeSubcommand?.(context)` at both sites; drop the `interaction` destructure if it becomes unused.

- [ ] **Step 4: Run the checks**

Run: `pnpm type-check && pnpm lint && pnpm test tests/unit/core/interactions`
Expected: all pass.

- [ ] **Step 5: Hand over**

Suggested message: `Pass the handler context to beforeSubcommand hooks`.

---

### Task 2: `UnhandledRejectionHandler`

**Files:**
- Create: `src/core/startup/IUnhandledRejectionHandler.ts`
- Create: `src/core/startup/UnhandledRejectionHandler.ts`
- Modify: `src/core/startup/index.ts` (export the new class so it self-registers)
- Modify: `src/dependencies/tokens.ts` (new token)
- Test: `tests/unit/core/startup/UnhandledRejectionHandler.test.ts`

**Interfaces:**
- Consumes: `IDiscordGateway.reportError(error: unknown): void` (`dependencyTokens.discordGateway`), `ILogger.error` (`dependencyTokens.logger`).
- Produces:
  - `interface IUnhandledRejectionHandler { handleRejection(reason: unknown): void }`
  - `dependencyTokens.unhandledRejectionHandler: InjectionToken<IUnhandledRejectionHandler>` = `Symbol.for("UnhandledRejectionHandler")`
  - `@Injectable(dependencyTokens.unhandledRejectionHandler) class UnhandledRejectionHandler`

Interface JSDoc: reports a promise rejection that nothing handled, so the process keeps running; never throws.

- [ ] **Step 1: Write the failing tests**

Follow `ShutdownHandler.test.ts`: `createTestContainer` with `overrides` registering `createFakeDiscordGateway()` and `createFakeLogger()`, then resolve `dependencyTokens.unhandledRejectionHandler` after `await using`.

```ts
it("reports the reason through the gateway", ...)
    // handleRejection(error) → gateway.reportError called exactly once with error; logger.error not called
it("reports a reason that is not an Error as it is", ...)
    // handleRejection("boom") → reportError called exactly once with "boom"
it("logs the reason and the reporting error when reporting throws", ...)
    // reportError.mockImplementation(() => { throw reportingError })
    // expect(() => handler.handleRejection(reason)).not.toThrow()
    // logger.error called with (expect.any(String), reason, reportingError)
it("never throws, even when the logger throws too", ...)
    // both mocks throw → expect(() => handler.handleRejection(reason)).not.toThrow()
```

- [ ] **Step 2: Run and watch them fail**

Run: `pnpm test tests/unit/core/startup/UnhandledRejectionHandler.test.ts`
Expected: FAIL, token/class does not exist.

- [ ] **Step 3: Implement**

Add the token (after `shutdownHandler`), the interface, and the class. `handleRejection` calls `reportError(reason)` in a `try`; on catch it calls `logger.error("Failed to report an unhandled rejection", reason, reportingError)` in a nested `try` whose catch swallows (`//` comment: nothing may escape into the process). Export from `startup/index.ts`.

- [ ] **Step 4: Run the checks**

Run: `pnpm type-check && pnpm lint && pnpm test tests/unit/core/startup tests/unit/dependencies`
Expected: all pass (the dependencies tests confirm registration).

- [ ] **Step 5: Hand over**

Suggested message: `Add a handler that reports unhandled rejections`.

---

### Task 3: Install the handler in `bootstrap`

**Files:**
- Modify: `src/core/bootstrap.ts` (`SignalSource` → `ProcessEventSource`, option `signalSource` → `processEventSource`, install the listener)
- Test: `tests/unit/core/bootstrap.test.ts`

**Interfaces:**
- Consumes: `dependencyTokens.unhandledRejectionHandler` (Task 2).
- Produces:

```ts
export interface ProcessEventSource {
    once(signal: "SIGINT" | "SIGTERM", listener: () => void): unknown;
    on(event: "unhandledRejection", listener: (reason: unknown) => void): unknown;
}
```

`BootstrapOptions.processEventSource?: ProcessEventSource`, defaulting to `process`. Update its JSDoc ("Where process signals and unhandled rejections come from. Defaults to the process.") and `bootstrap`'s JSDoc (it also reports unhandled rejections once the bot has started).

- [ ] **Step 1: Update the test fixture and write the failing tests**

Rename `signalSource` to `processEventSource` in the fixture and add `on: (event, listener) => { rejectionListeners.push(listener); }` with `let rejectionListeners: ((reason: unknown) => void)[]` reset in `beforeEach`. Register a `createFakeDiscordGateway()` in the existing `overrides` so reports are observable.

```ts
it("reports unhandled rejections after the bot has started, and keeps running", ...)
    // await runBootstrap(); expect(rejectionListeners).toHaveLength(1)
    // rejectionListeners[0](new Error("a")); rejectionListeners[0]("b")
    // gateway.reportError toHaveBeenNthCalledWith(1, error a) and (2, "b"); exit not called
it("does not listen for unhandled rejections when the start fails", ...)
    // botStarter.start rejects → rejectionListeners toHaveLength(0)
```

Also add `expect(rejectionListeners).toHaveLength(0)` next to `expect(signalListeners.size).toBe(0)` in "disposes what was acquired, then exits 1 and logs the error" if that reads better than a separate test (builder's call; keep one).

- [ ] **Step 2: Run and watch them fail**

Run: `pnpm test tests/unit/core/bootstrap.test.ts`
Expected: FAIL, no listener installed (type-check also flags the renamed option until Step 3).

- [ ] **Step 3: Implement**

Rename the type and option. After the `SIGTERM` registration, resolve `dependencyTokens.unhandledRejectionHandler` and call `processEventSource.on("unhandledRejection", (reason) => handler.handleRejection(reason))`. Add a `//` comment: from here on a stray rejection is reported and the bot keeps running; `uncaughtException` keeps Node's default.

- [ ] **Step 4: Run the full checks**

Run: `pnpm type-check && pnpm lint && pnpm test`
Expected: all pass.

- [ ] **Step 5: Hand over**

Suggested message (call out the behaviour change):

```
Report unhandled rejections instead of exiting

Behaviour change: an unhandled promise rejection no longer ends the
process. It is reported through the Discord client's error handling, the
same path as interaction errors, and the bot keeps running.
uncaughtException still ends the process.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```
