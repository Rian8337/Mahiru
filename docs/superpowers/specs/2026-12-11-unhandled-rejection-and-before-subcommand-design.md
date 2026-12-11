# Unhandled rejections and `beforeSubcommand` context — design

Phase 2 of the DI migration, first small change. Follows the phase 1 spec
(`2026-12-05-di-foundation-design.md`) and its conventions.

## Intent

1. Decide what the bot does on a process-level `unhandledRejection`. Today Node's default ends
   the process, and legacy code has about 400 floating promises, so any one of them can take the
   whole bot down.
2. Give `beforeSubcommand` the same `InteractionHandlerContext` that `run` receives (R24), before
   the first subcommand-group handler is migrated.

## Goals

- A stray rejection is reported and the bot keeps running.
- Reporting goes through the same path as interaction errors, so all errors that are not tied to a
  reply end up in one place.
- `beforeSubcommand` hooks receive `context` (with `interaction` and `language`).

## Non-goals

- `uncaughtException` handling: Node's default (process ends) stays.
- Fixing the floating promises in legacy code.
- Migrating any handler that uses `beforeSubcommand`.

## Anti-goals

- The rejection handler must never throw back into the process.
- Tests must not attach listeners to the real `process`.

## Approaches

Unhandled rejections (user decision, option A chosen):

- **A. Report and continue** — chosen. Each floating promise is mostly a per-interaction failure;
  ending the bot for each one costs more than the small risk of running on in a bad state.
- **B. Report, then graceful shutdown** via the existing `ShutdownHandler` — rejected: it would
  take the bot down on every stray rejection while ~400 floating promises remain, and it needs a
  supervisor to restart.

`beforeSubcommand`: only one sensible way — pass `context` instead of `interaction`.

## Design

### `beforeSubcommand`

- `IChatInputInteractionHandler.beforeSubcommand` and
  `ISubcommandGroupInteractionHandler.beforeSubcommand` in `src/core/interactions/handlers.ts`
  take `context: InteractionHandlerContext<ChatInputCommandInteraction>`. Update their JSDoc.
- `ChatInputRouter.runChain` passes `context` at both call sites.
- No migrated handler implements it today, so nothing else changes.
- Tests: the router test covers the command hook and the group hook receiving the context.

### Unhandled rejections

- New `IUnhandledRejectionHandler` with `handleRejection(reason: unknown): void`, implemented by
  an injectable `UnhandledRejectionHandler` (own DI token, explicit `@inject` per parameter).
- It reports through `IDiscordGateway.reportError(reason)`, the same path as `RunStep` and
  `InteractionDispatcher`.
- If reporting throws (e.g. the client is already destroyed during shutdown), it logs both the
  original reason and the reporting error through `ILogger.error`. It never throws.
- `bootstrap` installs the listener after `botStarter.start()` succeeds, next to the signal
  listeners. Startup failures stay with bootstrap's own try/catch.
- Bootstrap's `SignalSource` option widens to a `ProcessEventSource` (option renamed from
  `signalSource` to `processEventSource`) that also has
  `on(event: "unhandledRejection", listener: (reason: unknown) => void): unknown`. It still defaults
  to `process`. The existing bootstrap test is updated.
- **Intended behaviour change:** a stray rejection no longer ends the process. Call this out in
  the commit message and the PR.

## Left to the builder

- Files go in `src/core/startup/` next to `ShutdownHandler` (builder's call).
- Test names and fake shapes, following `tests/fakes/` conventions.
- Add `src/core/startup/UnhandledRejectionHandler.ts` to the `.oxlintrc.json` override if it is
  not already covered.
