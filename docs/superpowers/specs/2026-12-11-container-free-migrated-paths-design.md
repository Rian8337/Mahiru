# Container-free migrated paths — design

Phase 2 of the DI migration, second small change. Follows the phase 1 spec
(`2026-12-05-di-foundation-design.md`) and its conventions.

## Intent

Migrated code still reaches static classes that read the global container or hold global mutable
state. Because of that, its tests swap the container (`useContainer`, `createHandlerScope`) or
mutate and reset static maps. This change cuts those paths **before** more handlers are migrated,
so that new handler tests only need `createTestContainer` and fakes.

The user's concern is being able to substitute dependencies in tests without module mocks:
constructor injection plus spies on real objects is preferred over `vi.mock`, which is brittle.

## Goals

- No test of `src/core` (except the bridge and composition root below), `src/discord`,
  `src/services` or migrated handlers calls `useContainer` or mutates `CommandUtilManager`.
- `tests/setup/createHandlerScope.ts` and its test are deleted.
- Legacy behaviour is unchanged, and legacy callers keep using the statics.

## Non-goals

- Converting the legacy statics' callers (`MessageCreator`, `InteractionHelper`, `CommandHelper`:
  thousands of call sites). They migrate slowly, handler by handler.
- Legacy-only paths: `PPProcessorRESTManager`, `DroidHelper` / `getOfficialPool`, `IllegalMap`.
  They become injectable when migrated code first reaches them.
- `CommandUtilManager`'s event-utility maps, database persistence and `init`.
- Entry points that legitimately read the container: `bootstrap.ts`, `interactionCreate.ts`,
  `logError`, `deploy.ts`, `performAccountTransfer.ts`.

## Anti-goals

- Wrapping pure helpers in services. They stay static (rule below).
- Two sources of truth for any state or formatting logic.

## Rule for static helpers (user agreed)

- **Stays static:** pure, meaning the same input gives the same output, with no I/O and no hidden
  state (no `Config` reads, no container, no module-level mutable state). Constants such as
  `Config.botOwners` count as pure.
- **Becomes injectable when migrated code reaches it:** it does I/O, reads hidden state, or its
  logic is complex or slow enough that a caller's test should dictate its result rather than
  reproduce it. Examples are difficulty and PP calculation and replay analysis. Until then,
  `vi.spyOn` on the static method is the stopgap. Spying stops being enough once the global spy
  gets in the way, for example in concurrent tests.
- **Mixed classes get split:** pure methods stay, stateful methods move to a service.
- Randomness and time stay static until a test needs to pin them. A small injected random or clock
  service is added then.

## Approaches

Scope (user decision):

- **A. Cut only the paths migrated code reaches** (chosen). Medium-sized, and each later handler
  migration removes more of the statics.
- **B. Make the statics injectable and rewrite all callers.** Rejected: thousands of call sites in
  code that will be rewritten anyway.

How each hidden read is cut (user agreed):

1. **Service plus static wrapper** for stateful things. The state or logic moves into an injectable
   service, and the static member becomes a one-line delegate for legacy callers. This is the
   existing `InteractionHelper` → `interactionResponder` and `cooldownStore` pattern.
2. **Pass the hidden input as a parameter** when the only hidden thing is a value. The helper or
   method becomes pure.
3. **More values on the pipeline context.** Used only where it is already the pattern (`isOwner`),
   because the context cannot carry behaviour and would fill up.

## Changes

### Deploy command IDs (`Bot`): approach 2

`Bot.registerDeployCommands` reads `Config.deployCommandId` / `undeployCommandId`. `BotStarter`
(already injectable) injects `IConfig` and passes both IDs in. `Bot` is constructed with `new Bot()`
outside the container, so constructor injection does not fit. *Claude's call.*

Add `src/core/Bot.ts` to the oxlint override.

### Permission rejection in `ChatInputRouter`: approach 2

`CommandHelper.buildPermissionRejection` goes through `MessageCreator.createReject`, which reads
`Config.isDebug`. The router builds the text the way `PermissionStep` already does, with the
injected `II18nService` (keys `interactionPipeline:noPermissionToExecuteCommand` and
`interactionPipeline:requiredPermissions`) and the injected `IMessageFormatter`.

This deliberately changes the user-visible text of subcommand and group permission rejections
(user decision). Today it reads `…this command. You need these permissions:: \`Manage Server\`.`,
with a doubled colon and an empty Indonesian label. After the change it matches `PermissionStep`'s
top-level rejection: `…this command. You need these permissions: Manage Server`. `buildPermissionRejection` stays for
legacy callers. `CommandHelper.userFulfillsCommandPermission` / `checkPermission` stay static,
because they only read constants.

### Command settings state: approach 1

`CommandUtilManager.channelDisabledCommands`, `guildDisabledCommands`, `globallyDisabledCommands`
and `globalCommandCooldown` move into a new singleton `CommandSettingsStore` in
`src/services/commands/`. It serves two audiences through two interfaces (user decision, revised
after the first implementation exposed the raw maps to everyone):

- **`ICommandSettingsStore`** (`dependencyTokens.commandSettingsStore`) is what migrated code
  injects. It has queries only, with no collections and no writes: `isCommandEnabled(commandName,
  guildId, channelId)`, the `globalCooldown` property, `getGlobalCommandCooldown(commandName)`,
  `getGuildCommandCooldown(guildId, commandName)` and `getChannelCommandCooldown(channelId,
  commandName)`.
- **`ILegacyCommandSettingsState`** (`dependencyTokens.legacyCommandSettingsState`) carries the
  mutable maps and `globalCommandCooldown`, for `CommandUtilManager` only. `registerDependencies`
  registers this token with `useToken: dependencyTokens.commandSettingsStore`, so both tokens
  resolve the same singleton.

Write methods are deliberately not designed now. The legacy writers have bugs that proper methods
would fix, and that behaviour change belongs to the `/settings` migration:
- `setCommandCooldownInChannel` on an already-limited command puts the old object back, so the new
  cooldown never reaches memory, and it pushes a duplicate entry to the database.
- `setCommandCooldownInGuild` updates the database but not the in-memory cooldown, so a change only
  applies after a restart.

Details:
- `CooldownStep` and `EphemeralStep` inject `ICommandSettingsStore`.
- `CommandUtilManager`'s four statics become getters (and a setter for `globalCommandCooldown`)
  over `ILegacyCommandSettingsState`, resolved through the container. They return the same
  `Collection` instances, so legacy `.get`/`.set` mutations and `init` keep working unchanged.
- `CommandHelper.isCommandEnabled` delegates to the store.
- The `CooldownStep` / `EphemeralStep` tests build a real store and stop resetting static maps.

### `MessageCreator`: approach 1

`MessageCreator.createAccept` / `createReject` / `createWarn` delegate to the container's
`IMessageFormatter`. `createPrefixedMessage` takes its prefix as a parameter, so it is pure and stays
as it is. This removes the duplicated emoji-prefix logic, so parity holds
by construction. The parity test in `MessageFormatter.test.ts` is replaced by a small facade test of
`MessageCreator` that swaps the container directly, the way `InteractionHelper.test.ts` does.
*Claude's call.*

### Removing `createHandlerScope`

Once `MessageFormatter.test.ts` no longer uses it, delete `tests/setup/createHandlerScope.ts` and
`tests/unit/setup/createHandlerScope.test.ts`.

### Dispatcher and router tests

Remove `useContainer` from `InteractionDispatcher.test.ts`, `ChatInputRouter.test.ts` and
`Bot.test.ts`. The dispatcher test's comment says "rejection messages read `Config`", but no direct
read exists in `src/core/interactions`. The builder finds the transitive read (likely a legacy
fixture or a `CommandHelper` call) and cuts it with approach 1 or 2. If it lies in legacy code a
legacy fixture runs, that test may keep the swap, and the reason is recorded in the plan.

## End state (user confirmed)

Every static wrapper added or kept by approach 1 is a transitional bridge, and it is deleted once its
last legacy caller is migrated. That covers `MessageCreator.createAccept` / `createReject` /
`createWarn`, `CommandHelper.isCommandEnabled`, the `CommandUtilManager` command-state getters and
`Config`'s container-backed getters. `Config` shrinks to its constants. Pure statics are not bridges
and stay. None of these deletions happen in this change, because legacy callers remain.

## Constraints

- Conventions from the phase 1 spec and the handover: an explicit `@inject(token)` on every
  constructor parameter, public methods on interfaces, consumer-only JSDoc, and verb method names.
- Test-driven, and each test is seen failing first.
- The user commits. Claude hands over each reviewed task with a suggested commit message.

## Left to the builder

- Store file location and the exact interface method names, within the verb naming rule.
- Order of tasks. A suggestion: store, steps, `CommandUtilManager` delegation; then the router
  rejection; then `Bot`/`BotStarter`; then `MessageCreator` and the `createHandlerScope` removal;
  then the dispatcher test.
