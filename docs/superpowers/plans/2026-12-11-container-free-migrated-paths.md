# Container-Free Migrated Paths Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop migrated code from reading the global container or global mutable state, so its tests
need only `createTestContainer` and fakes, and delete `createHandlerScope`.

**Architecture:** Command settings state moves into an injectable `CommandSettingsStore`, and the
`CommandUtilManager` statics become getters over it (service plus static wrapper). The router's
permission rejection and `Bot`'s deploy IDs get their inputs injected or passed as parameters.
`MessageCreator` delegates to `IMessageFormatter`. Legacy callers keep using the statics.

**Tech Stack:** TypeScript, tsyringe, discord.js, vitest, oxlint, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-11-container-free-migrated-paths-design.md`

## Global Constraints

- Every constructor parameter gets an explicit `@inject(token)`, and public methods belong on interfaces.
- No `getContainer()` in migrated code. The bridges (`Config`, `MessageCreator`, `CommandHelper`,
  `CommandUtilManager`) may use it.
- JSDoc is consumer-facing only. Maintainer notes go in `//` comments. Interface JSDoc never
  describes the implementation.
- Methods are named as actions (`getX`, `isX`, `buildX`), not nouns.
- Test files contain no casts. Casts are allowed only inside fakes. Use `.toBeUndefined()`.
- Watch every new test fail before implementing.
- Legacy behaviour stays unchanged, except the router's permission rejection text, which the user
  decided to change (Task 3).
- Never touch the git index (`add`, `rm --cached`, `stash`, `reset`, `checkout`). Never commit.
  Hand over with a suggested commit message ending in
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks after each task: `pnpm type-check`, `pnpm lint`, `pnpm test <path>`, and
  `pnpm format` on touched files.

## Review Focus

- A DM interaction (`guildId` null) for a command disabled in some guild: it is enabled, and the
  guild map is not consulted. Test in Task 1.
- Legacy code mutating `CommandUtilManager.guildDisabledCommands` etc. at runtime (`init`, the
  `/settings` commands): the store sees the change, because it holds the same `Collection`
  instance. Test in Task 1.
- Legacy `CommandUtilManager.globalCommandCooldown = n`: the store's value changes. Test in Task 1.
- A non-English permission rejection from the router: translated through i18n, not the legacy
  localization. Test in Task 3.
- `MessageCreator` with `%s` format arguments in debug mode: same output as the formatter. Test in
  Task 5.

---

### Task 1: `CommandSettingsStore` and the legacy bridges over it

**Files:**
- Create: `src/services/commands/ICommandSettingsStore.ts`, `src/services/commands/CommandSettingsStore.ts`
- Modify: `src/dependencies/tokens.ts` (add the token next to `cooldownStore`), `src/services/index.ts` (export both)
- Modify: `src/utils/managers/CommandUtilManager.ts:25-46` (four statics become getters, plus a setter for the cooldown)
- Modify: `src/utils/helpers/CommandHelper.ts:436-460` (`isCommandEnabled` delegates)
- Test: `tests/unit/services/commands/CommandSettingsStore.test.ts`,
  `tests/unit/utils/managers/CommandUtilManager.test.ts`, `tests/unit/utils/helpers/CommandHelper.test.ts` (create any that do not exist)

**Interfaces:** (revised 2026-12-12, user decision: split by audience)
- Produces: `dependencyTokens.commandSettingsStore: InjectionToken<ICommandSettingsStore>`
  (`Symbol.for("CommandSettingsStore")`), with the class registered as a singleton via `@Injectable`.
- Produces: `ICommandSettingsStore`, queries only and with no collections. It is what migrated code injects.
  ```ts
  isCommandEnabled(commandName: string, guildId: Snowflake | null, channelId: Snowflake | null): boolean;
  readonly globalCooldown: number;
  getGlobalCommandCooldown(commandName: string): number | undefined;
  getGuildCommandCooldown(guildId: Snowflake, commandName: string): number | undefined;
  getChannelCommandCooldown(channelId: Snowflake, commandName: string): number | undefined;
  ```
  Each cooldown getter returns the raw stored value. `-1` means disabled and `undefined` means unset.
- Produces: `ILegacyCommandSettingsState` in `src/services/commands/ILegacyCommandSettingsState.ts`,
  for `CommandUtilManager` only (say so in its JSDoc). It holds the three mutable `Collection`s, with
  the current names and types, and `globalCommandCooldown: number`.
  `dependencyTokens.legacyCommandSettingsState: InjectionToken<ILegacyCommandSettingsState>`
  (`Symbol.for("LegacyCommandSettingsState")`) is registered in `registerDependencies`, after the class
  loop, with `container.register(token, { useToken: dependencyTokens.commandSettingsStore })`, so both
  tokens resolve the same singleton. `CommandSettingsStore` implements both interfaces.

- [ ] **Step 1: Write the failing store tests.** Use `new CommandSettingsStore()`. The disabled marker is `cooldown: -1` (or `-1` in the global map):
  - `isCommandEnabled("ping", "guild", "channel")` is `true` with empty state.
  - It is `false` when `globallyDisabledCommands` has `ping → -1`.
  - It is `false` when `guildDisabledCommands` has `guild → ping{cooldown:-1}`.
  - It is `false` when `channelDisabledCommands` has `channel → ping{cooldown:-1}`.
  - It is `true` when every level only has `cooldown: 30` / `30`.
  - It is `true` for `isCommandEnabled("ping", null, "channel")` when only the guild disables it (Review Focus 1).
  - `globalCooldown` starts at `0`. Each `get*CommandCooldown` returns `undefined` when unset, and the stored value (including `-1`) when set. Arrange state through the concrete class's legacy maps.
- [ ] **Step 2: Write the failing bridge tests.** These are legacy wrapper tests, so they swap the container the way `InteractionHelper.test.ts` does: `createTestContainer()`, then `useContainer`, and restore the root `container` in `afterEach`.
  - `testContainer.resolve(dependencyTokens.legacyCommandSettingsState)` is `toBe` `testContainer.resolve(dependencyTokens.commandSettingsStore)`, the same singleton. `CommandUtilManager.guildDisabledCommands` is `toBe` the legacy state's collection, and the same holds for the channel and global maps (Review Focus 2).
  - `CommandUtilManager.globalCommandCooldown = 15` makes `store.globalCooldown` return `15`, and the getter reads it back (Review Focus 3).
  - `CommandHelper.isCommandEnabled(createFakeChatInput({ commandName: "ping", guildId: "guild" }))` returns `false` after the legacy state's global map gets `ping → -1`.
- [ ] **Step 3: Run the tests** with `pnpm test tests/unit/services/commands tests/unit/utils/managers/CommandUtilManager.test.ts tests/unit/utils/helpers/CommandHelper.test.ts`. Expected: they FAIL, because the module, token and getters do not exist yet.
- [ ] **Step 4: Implement.**
  - The store's `isCommandEnabled` has the same hierarchy as today's `CommandHelper.isCommandEnabled`: global, then guild (only when `guildId !== null`), then channel.
  - In `CommandUtilManager`, `static get channelDisabledCommands()` and the other getters resolve `dependencyTokens.legacyCommandSettingsState` through `getContainer()` on every access, and the cooldown also gets `static set`. Event-utility maps, `init` and persistence are unchanged.
  - `CommandHelper.isCommandEnabled(interaction)` passes `interaction.commandName`, `interaction.guildId` and `interaction.channelId` to the store.
- [ ] **Step 5: Run the tests again, plus `pnpm test tests/unit/core/startup`.** Expected: PASS. `LegacyStartup` still calls `CommandUtilManager.init`.
- [ ] **Step 6: Hand over.** Suggested message: `Move command settings state into an injectable store`.

### Task 2: Pipeline steps read the store

**Files:**
- Modify: `src/core/interactions/pipeline/steps/CooldownStep.ts` (constructor, and the 8 `CommandUtilManager` reads)
- Modify: `src/core/interactions/pipeline/steps/EphemeralStep.ts` (constructor, line 44)
- Test: `tests/unit/core/interactions/pipeline/steps/CooldownStep.test.ts`, `EphemeralStep.test.ts`

**Interfaces:**
- Consumes: `ICommandSettingsStore` and `dependencyTokens.commandSettingsStore` (Task 1).
- Produces: `new CooldownStep(cooldownStore, commandSettings, formatter)` and `new EphemeralStep(config, commandSettings)`. Each new parameter is `@inject(dependencyTokens.commandSettingsStore) private readonly commandSettings: ICommandSettingsStore`.

- [ ] **Step 1: Update the tests first.**
  - Each test builds `settings = new CommandSettingsStore()` in `beforeEach` and passes it to the constructor.
  - Every `CommandUtilManager.x` write becomes a write to `settings.x`, through the concrete class's legacy maps, which is how tests arrange state.
  - Delete the `afterEach` blocks that clear static maps, and the `CommandUtilManager` import.
  - Assertions stay as they are.
- [ ] **Step 2: Run** `pnpm test tests/unit/core/interactions/pipeline/steps`. Expected: type errors or FAIL, because the constructors do not take the store yet.
- [ ] **Step 3: Implement.**
  - `CooldownStep` uses the query methods wherever it read `CommandUtilManager.*`: `globalCooldown`, `getGlobalCommandCooldown(name)`, and the guild and channel getters (only when the id is non-null). The `?? 0` fallbacks and the tie-break logic stay unchanged.
  - `EphemeralStep` calls `this.commandSettings.isCommandEnabled(chatInput.commandName, chatInput.guildId, chatInput.channelId)` and drops the `CommandHelper` import.
- [ ] **Step 4: Run** `pnpm test tests/unit/core/interactions`. Expected: PASS, and the dispatcher tests still resolve the steps from the container.
- [ ] **Step 5: Hand over.** Suggested message: `Inject command settings into the cooldown and ephemeral steps`.

### Task 3: Router permission rejection through i18n

**Files:**
- Modify: `src/core/interactions/routers/ChatInputRouter.ts:219-224` (constructor) and `:609-637` (`checkPermissions`)
- Test: `tests/unit/core/interactions/routers/ChatInputRouter.test.ts` (`createRouter` near line 140, `buildExpectedRejection` near line 734, `beforeEach`/`afterEach` near line 166)

**Interfaces:**
- Produces: `new ChatInputRouter(client, responder, i18n: II18nService, formatter: IMessageFormatter)`, injected by `dependencyTokens.i18n` and `dependencyTokens.messageFormatter`.

- [ ] **Step 1: Update the tests.**
  - `createRouter` passes `new I18nService()` and `new MessageFormatter(buildTestConfig())`.
  - `buildExpectedRejection(permissions, language)` returns `new MessageFormatter(buildTestConfig()).formatReject(` + the `interactionPipeline` text `)`.
  - Pin the English case of the group test as a literal: `"I'm sorry, you do not have the permission to execute this command. You need these permissions: " + PermissionHelper.getPermissionString(["ManageGuild"])`.
  - Add a test like "rejects in the interaction's language" with `language: "kr"`, expecting the `kr` strings (`죄송해요, 이 명령어를 실행할 권한이 없어요.` …). If an existing test already covers a non-English language, adapt it instead (Review Focus 4).
  - Remove the `useContainer` `beforeEach`/`afterEach`, along with the `MessageCreator`, `ConstantsLocalization` and `CommandHelperLocalization` imports, and `Constants` if it becomes unused.
- [ ] **Step 2: Run** `pnpm test tests/unit/core/interactions/routers/ChatInputRouter.test.ts`. Expected: FAIL (constructor arity, and the old text).
- [ ] **Step 3: Implement.**
  - The rejection content is `this.formatter.formatReject(\`${t("interactionPipeline:noPermissionToExecuteCommand")} ${t("interactionPipeline:requiredPermissions", { permissions: PermissionHelper.getPermissionString(permissions) })}\`)`, where `t` is `this.i18n.translate` with the context's `language`.
  - Keep `interaction.ephemeral = true` and the `responder.reply(interaction, { content })` shape.
  - `CommandHelper.userFulfillsCommandPermission` stays.
  - `CommandHelper.buildPermissionRejection` stays for legacy callers.
- [ ] **Step 4: Run** `pnpm test tests/unit/core/interactions`. Expected: PASS. If a failure shows the test still needs the container, trace the read and cut it with approach 1 or 2 from the spec.
- [ ] **Step 5: Hand over.** Suggested message: `Build the router's permission rejection through i18n`.

### Task 4: Deploy command IDs passed to `Bot`

**Files:**
- Modify: `src/core/Bot.ts:82-88`, `src/core/startup/BotStarter.ts:65`, `.oxlintrc.json` (add `"src/core/Bot.ts"` to the migrated-files override)
- Test: `tests/unit/core/Bot.test.ts`, `tests/unit/core/startup/BotStarter.test.ts:112-114`

**Interfaces:**
- Produces: `registerDeployCommands(registry: IInteractionLookup, commandIds: Pick<IConfigService, "deployCommandId" | "undeployCommandId">, forceRegister?: boolean): Promise<void>`. `BotStarter` passes `this.config`.

- [ ] **Step 1: Update the tests.**
  - In `Bot.test.ts`, every call passes `testConfig` as the second argument (`true` moves to third). Remove `createTestContainer`, `useContainer` and the container imports.
  - In `BotStarter.test.ts`, expect `toHaveBeenCalledExactlyOnceWith(container.resolve(dependencyTokens.interactionRegistry), container.resolve(dependencyTokens.config))`.
- [ ] **Step 2: Run** `pnpm test tests/unit/core/Bot.test.ts tests/unit/core/startup/BotStarter.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Read the two IDs from `commandIds`, and drop the `Config` import from `Bot.ts`. Add `Bot.ts` to the override.
- [ ] **Step 4: Run** `pnpm lint`. If `no-floating-promises` now flags `Bot.ts`, add `void` only where the call is already fire-and-forget today, and list each one in the handover. Then run `pnpm test tests/unit/core`. Expected: PASS.
- [ ] **Step 5: Hand over.** Suggested message: `Pass the deploy command IDs to registerDeployCommands`.

### Task 5: `MessageCreator` delegates to the formatter, and `createHandlerScope` is removed

**Files:**
- Modify: `src/utils/creators/MessageCreator.ts` (`createAccept`/`createReject`/`createWarn`. Remove the private prefix getters and `getPrefixEmojiIds`. `createPrefixedMessage` is unchanged.)
- Modify: `tests/unit/discord/MessageFormatter.test.ts` (delete the parity `it.each` and the `createHandlerScope`/`MessageCreator` imports)
- Create: `tests/unit/utils/creators/MessageCreator.test.ts`
- Delete: `tests/setup/createHandlerScope.ts`, `tests/unit/setup/createHandlerScope.test.ts`

**Interfaces:**
- Consumes: `dependencyTokens.messageFormatter` and `IMessageFormatter.formatAccept/formatReject/formatWarn(content, ...args)`.

- [ ] **Step 1: Write the failing test.** "delegates to the formatter of the current container": register a fake formatter (`vi.fn` per method, returning `"accept"`, `"reject"` and `"warn"`) via `overrides` and swap the container with `useContainer`. `MessageCreator.createReject("%s no", "x")` returns `"reject"`, and the fake was called with `("%s no", "x")`; the same holds for the other two. Add a second case with the real `MessageFormatter` and `buildTestConfig(true)`: `MessageCreator.createAccept("%s ok", "x")` equals `new MessageFormatter(buildTestConfig(true)).formatAccept("%s ok", "x")` (Review Focus 5).
- [ ] **Step 2: Run** `pnpm test tests/unit/utils/creators`. Expected: the first case FAILS, because the fake is not called.
- [ ] **Step 3: Implement** each method as a one-line `getContainer().resolve(dependencyTokens.messageFormatter).formatX(content, ...args)`. Then delete the parity test and the two `createHandlerScope` files.
- [ ] **Step 4: Run** `pnpm test`, the whole suite, because `MessageCreator` is used everywhere. Also run `pnpm type-check`, which catches leftover `createHandlerScope` imports. Expected: PASS.
- [ ] **Step 5: Hand over.** Suggested message: `Delegate MessageCreator to the message formatter`.

### Task 6: Dispatcher tests without the container swap, and the lint guard

**Files:**
- Modify: `tests/unit/core/interactions/InteractionDispatcher.test.ts` (`createHarness` near line 85, `createRegisteredHarness` near line 633, the expectation at line 704)
- Modify: `.oxlintrc.json` (the migrated-files override's `no-restricted-imports` paths)

- [ ] **Step 1: Update the test.**
  - Remove both `useContainer` calls and their restores. The `[Symbol.asyncDispose]` methods keep only the container disposal.
  - The line-704 expectation becomes `new MessageFormatter(buildTestConfig()).formatReject(...)`.
  - Drop the `MessageCreator` import.
- [ ] **Step 2: Run** `pnpm test tests/unit/core/interactions/InteractionDispatcher.test.ts`. Expected: PASS. If a test fails because something still reads the root container, find the read. Cut it with approach 1 or 2 if it lies in migrated code. If it lies in legacy code that a legacy fixture runs, keep a `useContainer` in that one test, with a `//` comment naming the read, and report it in the handover.
- [ ] **Step 3: Add restricted imports** to the override's `paths`: `@core/Config` ("Inject dependencyTokens.config."), `@utils/creators/MessageCreator` ("Inject dependencyTokens.messageFormatter.") and `@utils/managers/CommandUtilManager` ("Inject dependencyTokens.commandSettingsStore."). Run `pnpm lint`. Expected: no errors. Any hit is migrated code that still reaches a bridge, and it is fixed here.
- [ ] **Step 4: Verify the finish line.** Run `pnpm test`, `pnpm type-check` and `pnpm lint`, all expected to pass. Then grep `tests/unit/core tests/unit/discord tests/unit/services tests/unit/interactions` for `useContainer`. The only expected hit is `tests/unit/services/config/ConfigService.test.ts`, which tests the `Config` bridge itself. `Bot`, the dispatcher (unless Step 2 recorded an exception) and the router must not appear. List every hit in the handover.
- [ ] **Step 5: Hand over.** Suggested message: `Drop the container swap from dispatcher tests and guard bridge imports`.
