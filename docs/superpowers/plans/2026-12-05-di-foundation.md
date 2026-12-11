# DI Foundation & Interaction Layer (Phase 1) Implementation Plan

> **Naming note:** names in this plan were superseded during execution. Ruling R18 renamed the handler decorators and meta types (`ChatInputInteractionHandler`, `IChatInputInteractionHandler`, `ChatInputMeta`, `ModalSubmitMeta`, and so on). R23 made the startup services injectable (`IShutdownHandler` and the other `I*` startup interfaces) instead of factory functions. R24 changed handlers to `run(context: InteractionHandlerContext)` and renamed the pipeline's context to `InteractionPipelineContext`. Task 22b made the message formatter injectable. Fakes live in `tests/fakes/fake*.ts` and are named `createFake*`. The plan body below is left as written.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Mahiru's tooling, introduce tsyringe DI, and add one class-based interaction layer covering every interaction kind. It has one shared pipeline, Discord access goes through injectable services, and one reference handler of each kind is migrated with tests. Legacy handlers keep working unchanged.

**Architecture:**
- The work lands as leading tooling commits, then DI infrastructure: container, config, i18n, Mongo connections and repositories, scheduler, locale, responder, gateway, and prompt.
- Static legacy facades (`Config`, `DatabaseManager`, `InteractionHelper`, `CommandHelper.getLocale`, `Manager.client`) are backed by the same DI instances.
- A folder-walking loader registers new-model handlers by path. One registry and one pipeline serve both new and legacy handlers, so the five `runX.ts` utilities are deleted.

**Tech Stack:** Node 26, TypeScript 7 (CommonJS, `node16` resolution), tsc-alias, discord.js 14, tsyringe + reflect-metadata, zod 4, i18next, mongodb + mongodb-memory-server, mysql2, Vitest 5, oxlint (type-aware) + oxfmt.

**Spec:** `docs/superpowers/specs/2026-12-05-di-foundation-design.md`. Read it alongside this plan. Section references (§) point there.

## Global Constraints

- Never name the user's private reference project in code, comments, commits, docs or PRs. If a reference is needed, say "another project".
- Node 26 everywhere: `engines.node` is `">=26"`, CI `node-version` is `26` in every job, and `@types/node` is `^26`.
- Phase 1 must not change the behaviour of legacy handlers: gate order, cooldown semantics, ephemeral rules, log lines and error replies all stay the same. Mechanical import and format rewrites are allowed.
- There is one live instance of each piece of shared state: one Mongo client per cluster, one mysql2 pool, one cooldown set, one maintenance flag.
- Every constructor parameter uses an explicit `@inject(token)`. Enable `experimentalDecorators` only, never `emitDecoratorMetadata`.
- `tokens.ts` imports interfaces with `import type` only.
- New code never uses `instanceof` against discord.js classes. Use type guards (`isChatInputCommand()`, `channel?.type`, …) so that plain-object fakes work.
- Anything that owns a resource (connection, pool, client, timer, collector) implements `[Symbol.dispose]` or `[Symbol.asyncDispose]` (§5.11).
- Internal language codes stay `en | kr | id | es`.
- Required env vars (§5.2):
  - always: `DROID_API_KEY`, `OSU_API_KEY`, `ELAINA_DB_KEY`, `ALICE_DB_KEY`, `OFFICIAL_DB_HOSTNAME`, `OFFICIAL_DB_USERNAME`, `OFFICIAL_DB_PASSWORD`, `OFFICIAL_DB_NAME`, `OFFICIAL_DB_PREFIX`, `DROID_SERVER_INTERNAL_KEY`, `DPP_BROKER_URL`, `DPP_BROKER_KEY`, `DPP_SCORE_SERVICE_URL`, `DPP_SCORE_SERVICE_KEY`
  - in production: `BOT_TOKEN`, `BOT_DEPLOY_ID`, `BOT_UNDEPLOY_ID`
  - in debug: `DEBUG_BOT_TOKEN`, `DEBUG_BOT_DEPLOY_ID`, `DEBUG_BOT_UNDEPLOY_ID`
  - optional, with a startup warning: `TATSU_API_KEY`, `YOUTUBE_API_KEY`, `DISCORD_OAUTH_BACKEND_INTERNAL_KEY`
  - optional, silent: `OFFICIAL_DB_PORT`
- Tests live in `tests/` (`setup/`, `mocks/`, `fakes/`, `unit/` mirroring `src/`, `integration/`) and are never placed under `src/`.
- New path aliases: `@dependencies/*`, `@services/*`, `@discord/*`, `@repositories/*`, `@locales/*`, and `@test/*` (tests only). Add each one to `tsconfig.json` and `vitest.config.mts` in the task that creates its folder.

## Review Focus

1. **A missing `.env` file in production** must not crash startup. dotenv silently ignored a missing file, but `process.loadEnvFile()` throws `ENOENT`. Production may inject env vars through pm2 instead. Pinned in Task 5.
2. **An interaction that expires** (Discord error 10062, "Unknown interaction"), or a gate reply that otherwise rejects, must be reported through the gateway. It must never become an unhandled rejection that kills the process. Pinned in Task 18.
3. **DM invocations:** `member` and `guildId` are null. A slash command with `permissions` must reject a non-owner in a DM. A command reply in a DM must never be ephemeral, because `inGuild()` is false. Pinned in Task 17.
4. **customIds with zero or several `#` segments** must route on `split("#")[0]`, so `"createSupportTicket"` and `"x#a#b"` both work. Pinned in Task 16.
5. **A second `SIGINT` during shutdown, or a hanging dispose,** must not start a second shutdown. The force-exit timeout must still fire. Pinned in Task 19.

---

## Part A — Tooling (separate leading commits)

### Task 1: TypeScript 7, node16 resolution, tsc-alias, Node 26

**Files:**
- Modify: `package.json`, `tsconfig.json`, `src/main.ts:1`, plus every file with a bare baseUrl import (406 files, rewritten by a codemod)
- Create: `tsconfig.build.json`

**Interfaces:**
- Produces: the build command `tsc -p tsconfig.build.json && tsc-alias -p tsconfig.build.json`, emitting `dist/main.js` with `dist/` mirroring `src/`. Every import uses `@<alias>/` or a relative path, with no bare `structures/...` style imports left.

- [ ] **Step 1: Install the toolchain**
  - Run `pnpm add -D typescript@^7 tsc-alias @types/node@^26` and `pnpm remove module-alias`.
  - In `package.json`, set `engines.node` to `">=26"` and delete the `_moduleAliases` block.
- [ ] **Step 2: Rewrite `tsconfig.json`**
  - Remove `baseUrl`.
  - Set `module` and `moduleResolution` to `"node16"`, `target` to `"es2022"`, and `lib` to `["es2022", "esnext.disposable"]`.
  - Add `experimentalDecorators: true` and `resolveJsonModule: true`.
  - Rewrite each `paths` entry relative to the tsconfig, e.g. `"@core/*": ["./src/core/*"]`.
  - Set `include` to `["src", "tests"]` and drop the `**/*.test.ts` exclude.
  - Create `tsconfig.build.json`: it extends `./tsconfig.json`, sets `compilerOptions.rootDir` to `"./src"`, and sets `exclude` to `["tests", "node_modules", "dist"]`.
- [ ] **Step 3: Codemod the bare imports**
  - Write a throwaway Node script in the session scratchpad. Do not commit it.
  - It rewrites `from "(core|database|enums|events|interactions|localization|structures|utils)/` to `from "@$1/` in every `src/**/*.ts`.
  - It also rewrites the same prefixes inside `import("…")` and `await import(\`…\`)` strings.
  - Run it.
  - Verify: `grep -rEn "from \"(core|database|enums|events|interactions|localization|structures|utils)/" src` prints nothing.
- [ ] **Step 4: Update the entry point and scripts**
  - Delete `import "module-alias/register";` from `src/main.ts`.
  - Set the `package.json` scripts:
    - `build`: `tsc -p tsconfig.build.json && tsc-alias -p tsconfig.build.json`
    - `type-check`: `tsc --noEmit`
  - Delete `build-windows` and `build-linux`. Add `clean` as `node -e "require('fs').rmSync('dist',{recursive:true,force:true})"`.
- [ ] **Step 5: Verify**
  - Run `pnpm type-check`, `pnpm build` and `pnpm test`. All must pass.
  - Fix TS 7 errors in place, with no behaviour changes.
  - `node -e "require('./dist/core/Constants')"` must load without "Cannot find module '@core/…'". That proves tsc-alias rewrote the paths.
- [ ] **Step 6: Hand over for user review** (do not commit). Suggested commit message: `Upgrade to TypeScript 7 with node16 resolution and tsc-alias`.

### Task 2: Move tests to `tests/`

**Files:**
- Move: the 7 `src/**/*.test.ts` files to `tests/unit/<same path under src>`. For example, `src/utils/helpers/StringHelper.test.ts` goes to `tests/unit/utils/helpers/StringHelper.test.ts`.
- Create: `tests/setup/setup.ts` (empty for now: `export {};`)
- Modify: `vitest.config.mts`, `tsconfig.json` (add `"@test/*": ["./tests/*"]`)

- [ ] **Step 1:** Move the files with `git mv`. Rewrite their relative imports (`./StringHelper`) to aliases (`@utils/helpers/StringHelper`). Leave the test logic untouched.
- [ ] **Step 2:** In `vitest.config.mts`:
  - Add a `test` alias pointing at `./tests/`.
  - Set `include` to `["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"]`.
  - Set `setupFiles` to `["./tests/setup/setup.ts"]`, `mockReset: true` and `passWithNoTests: false`.
- [ ] **Step 3:** Run `pnpm test`. Expect the same pass count as before the move (7 files).
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Move tests to top-level tests folder`.

### Task 3: oxlint replaces ESLint; CI on Node 26 with a lint job

**Files:**
- Create: `.oxlintrc.json`
- Delete: `eslint.config.mjs`
- Modify: `package.json`, `.github/workflows/*.yml`

- [ ] **Step 1:** Run `pnpm remove eslint @eslint/js @typescript-eslint/eslint-plugin @typescript-eslint/parser typescript-eslint` and `pnpm add -D oxlint oxlint-tsgolint`.
- [ ] **Step 2:** Write `.oxlintrc.json`:
  - `"$schema": "./node_modules/oxlint/configuration_schema.json"`
  - `plugins`: `["typescript", "oxc", "import", "node", "vitest"]`
  - `options.typeAware`: `true`
  - `ignorePatterns`: `["dist/**"]`
  - `rules`: `"typescript/no-non-null-assertion": "off"` and `"typescript/unified-signatures": "off"`
  - an override for `tests/**` that turns off `typescript/unbound-method` and `vitest/expect-expect`
- [ ] **Step 3:** Replace the `analyze-code` script with `"lint": "oxlint"`. Run `pnpm lint`.
  - Fix violations whose fix is mechanical.
  - For each remaining rule that still has violations, set it to `"off"` in the config with a `// TODO(phase-2): N violations` comment.
  - `pnpm lint` must exit 0.
- [ ] **Step 4:** In CI:
  - Change every `node-version: 24` to `26` and rename the step to `Install Node.js v26`.
  - Add a `lint` job, a copy of the build job that runs `pnpm lint` instead of `pnpm type-check`.
- [ ] **Step 5: Hand over for user review** (do not commit). Suggested commit message: `Replace ESLint with type-aware oxlint; run CI on Node 26`.

### Task 4: oxfmt replaces Prettier

**Files:**
- Create: `.oxfmtrc.json`, `.git-blame-ignore-revs`
- Modify: `package.json`, every source file (reformat only)

- [ ] **Step 1:** Run `pnpm remove prettier` and `pnpm add -D oxfmt`.
  - Write `.oxfmtrc.json` with `$schema` `./node_modules/oxfmt/configuration_schema.json`, `tabWidth` 4, `printWidth` 80, `sortPackageJson` false, and `ignorePatterns` `["*.json", "*.yml", "*.yaml", "dist/", "node_modules/"]`.
  - Replace the `format-code` script with `"format": "oxfmt"`.
- [ ] **Step 2: Hand over the config change for user review** (do not commit). Suggested commit message: `Replace Prettier with oxfmt`.
- [ ] **Step 3:** Run `pnpm format`. Then run `pnpm type-check && pnpm lint && pnpm test`; all must pass.
- [ ] **Step 4: Hand over the reformat for user review** (do not commit). Suggested commit message: `Reformat codebase with oxfmt`.
- [ ] **Step 5:** After the user has committed the reformat, write that commit's full hash, with a comment line, to `.git-blame-ignore-revs`. Hand over for user review (do not commit). Suggested commit message: `Ignore oxfmt reformat in git blame`.

### Task 5: Dependency updates; drop dotenv

**Files:**
- Create: `src/environment.ts`, `tests/unit/environment.test.ts`
- Modify: `package.json`, `src/main.ts`, `src/database/official/OfficialDatabasePool.ts`, `src/database/official/OfficialDatabaseTables.ts`, `src/utils/managers/BeatmapManager.ts` (only if the d3 7 API requires it), `src/interactions/commands/Bot Creators/ask/ask.ts`, `src/events/messageCreate/utils/geminiRequest.ts` (only if the genai 3 API requires it), `pnpm-workspace.yaml` (the `minimumReleaseAgeExclude` versions)

**Interfaces:**
- Produces: `loadEnvironmentFile(path?: string): boolean` in `src/environment.ts`. It returns `true` if the file was loaded and `false` if it does not exist. The module calls it once, as a side effect, on import.

- [ ] **Step 1: Write the failing test** `tests/unit/environment.test.ts`:
  ```ts
  it("returns false and does not throw when the file is missing", () => {
      expect(loadEnvironmentFile("does-not-exist.env")).toBe(false);
  });
  it("loads variables from an existing file", () => {
      // write a temp file with `MAHIRU_TEST_VAR=1` under os.tmpdir()
      expect(loadEnvironmentFile(tmpPath)).toBe(true);
      expect(process.env.MAHIRU_TEST_VAR).toBe("1");
  });
  ```
- [ ] **Step 2:** Run `pnpm vitest run tests/unit/environment.test.ts`. Expect FAIL: the module is not found.
- [ ] **Step 3: Implement `src/environment.ts`**
  - `loadEnvironmentFile(path = ".env")` returns `false` when `!existsSync(path)`; otherwise it calls `process.loadEnvFile(path)` and returns `true`.
  - The module body calls `loadEnvironmentFile()`.
  - Make `import "./environment";` the **first** import in `src/main.ts`. CommonJS evaluates imports in order, and `OfficialDatabasePool` reads `process.env` at import time.
  - Remove `config()` and the `dotenv` imports from the two official DB files and `main.ts`. Run `pnpm remove dotenv`.
- [ ] **Step 4:** Run the test. Expect PASS.
- [ ] **Step 5: Hand over for user review** (do not commit). Suggested commit message: `Replace dotenv with process.loadEnvFile`.
- [ ] **Step 6: Bulk-update minors and patches** with `pnpm update` (no `--latest`). Run `pnpm type-check && pnpm test`, then hand over for user review (do not commit). Suggested commit message: `Update dependencies (minor/patch)`.
- [ ] **Step 7: Update the majors, one commit each.** Each one is verified by `pnpm type-check && pnpm test`, plus `pnpm build && node -e "require('./dist/<module path>')"` for the module that uses it:
  1. `pnpm add d3@^7 && pnpm add -D @types/d3@^7`. d3 7 is ESM-only and is loaded through Node's `require(esm)`; there is one user, `BeatmapManager.ts`. Hand over for user review (do not commit). Suggested commit message: `Update d3 to 7`.
  2. `pnpm add @google/genai@^3`, fixing the API changes in `ask.ts` and `geminiRequest.ts`. Hand over for user review (do not commit). Suggested commit message: `Update @google/genai to 3`.
  3. `pnpm update-osu-libraries-beta`, and update the `minimumReleaseAgeExclude` versions to match. Hand over for user review (do not commit). Suggested commit message: `Update osu! libraries`.

---

## Part B — DI infrastructure

### Task 6: Container, decorator, registration, test container

**Files:**
- Create:
  - `src/dependencies/container.ts`, `src/dependencies/decorator.ts`, `src/dependencies/register.ts`, `src/dependencies/tokens.ts`, `src/dependencies/RuntimeInstances.ts`
  - `tests/setup/setup.ts` (replacing the stub), `tests/setup/createTestContainer.ts`
  - `tests/unit/dependencies/register.test.ts`
- Modify: `package.json` (`pnpm add tsyringe reflect-metadata`), `tsconfig.json` and `vitest.config.mts` (add the `@dependencies` alias)

**Interfaces:**
- Produces:
  - `getContainer(): DependencyContainer` and `useContainer(c: DependencyContainer): void`
  - `Injectable(token: InjectionToken): ClassDecorator`. It stores `"registrationToken"` metadata, appends the class to the `"classes"` list on `globalThis`, and applies tsyringe's `injectable()`.
  - `registerDependencies(container: DependencyContainer, instances: RuntimeInstances): void`. It registers each runtime instance with `registerInstance`, then each `Injectable` class with `registerSingleton(token, cls)`. It throws `Class X has no registration token` for a class that has none.
  - `interface RuntimeInstances { config: IConfigService; discordClient: Bot; aliceDb: Db; elainaDb: Db; officialDb: Pool }`. Later tasks fill in the types; `Pool` comes from `mysql2/promise`.
  - `dependencyTokens`, an `as const` object of `Symbol.for(name) as InjectionToken<I…>`. Every later task adds its tokens here.
  - `createTestContainer(options?: { instances?: Partial<RuntimeInstances>; overrides?: (c: DependencyContainer) => void }): Promise<DependencyContainer & AsyncDisposable>`
    - It returns a child of tsyringe's root container, registered through `registerDependencies`.
    - The default placeholders are `{} as Db` and `{} as Pool`, a `{} as Bot`, and a `{} as IConfigService` config. Task 7 replaces the config placeholder with `testConfig`.
    - Disposing it calls `container.dispose()`.

- [ ] **Step 1: Write the failing test** `tests/unit/dependencies/register.test.ts`:
  ```ts
  it("registers every dependency token", async () => {
      await using container = await createTestContainer();
      for (const [name, token] of Object.entries(dependencyTokens)) {
          expect(container.isRegistered(token, true), name).toBe(true);
      }
  });
  it("throws for an injectable without a registration token", () => { /* push a bare class into the "classes" metadata list, expect registerDependencies to throw /no registration token/ */ });
  ```
- [ ] **Step 2:** Run it and confirm it fails.
- [ ] **Step 3:** Implement the files.
  - `tests/setup/setup.ts` is `import "reflect-metadata";`.
  - `register.ts` imports the barrels (`import "@services";` and so on) for their side effects. Add each barrel import in the task that creates the barrel.
- [ ] **Step 4:** Run it and confirm it passes. Until later tasks add tokens, the completeness test iterates an empty object.
- [ ] **Step 5: Hand over for user review** (do not commit). Suggested commit message: `Add tsyringe dependency container and registration`.

### Task 7: Config service + legacy `Config` facade

**Files:**
- Create:
  - `src/services/config/environmentSchema.ts`, `src/services/config/IConfigService.ts`, `src/services/config/ConfigService.ts`, `src/services/index.ts` (barrel)
  - `tests/setup/testConfig.ts`
  - `tests/unit/services/config/ConfigService.test.ts`
- Modify:
  - `src/core/Config.ts`: `maintenance`, `maintenanceReason` and `isDebug` become static getters and setters backed by the current container's config service. The constant lists stay where they are and are re-exposed by the service.
  - `src/globals.d.ts`: delete the `ProcessEnv` augmentation.
  - Every `process.env.X` read outside `src/services/config/`. Replace it with `Config.env.X`, a static getter on the facade, so the 30 legacy sites stay one-liners.
  - `src/dependencies/tokens.ts`: add `config`.

**Interfaces:**
- Produces:
  - `parseEnvironment(env: NodeJS.ProcessEnv, isDebug: boolean): { env: Environment; warnings: string[] }`. It throws a `ZodError` listing every missing variable.
  - `interface IConfigService { readonly env: Environment; readonly isDebug: boolean; readonly botOwners: readonly Snowflake[]; readonly verifyPerm; readonly ppChannel; readonly activityList; readonly avatarList; maintenance: boolean; maintenanceReason: string; readonly botToken: string; readonly deployCommandId: Snowflake; readonly undeployCommandId: Snowflake }`
  - `botToken`, `deployCommandId` and `undeployCommandId` pick the debug or production variables.
  - `ConfigService` is constructed by `main.ts` and passed as a runtime instance, not `@Injectable`.

- [ ] **Step 1: Write the failing tests:**
  - `it("requires BOT_TOKEN in production but not DEBUG_BOT_TOKEN")`
  - `it("requires DEBUG_BOT_TOKEN in debug but not BOT_TOKEN")`
  - `it("requires DROID_SERVER_INTERNAL_KEY and all DPP_* variables")`. Each must appear in `ZodError.issues[].path`.
  - `it("warns, without failing, for missing TATSU_API_KEY, YOUTUBE_API_KEY, DISCORD_OAUTH_BACKEND_INTERNAL_KEY")`. Expect 3 entries in `warnings`.
  - `it("legacy Config.maintenance reads and writes the container's service")`. Set `Config.maintenance = true` and expect `service.maintenance` to be true.
- [ ] **Step 2:** Run the tests and confirm they fail.
- [ ] **Step 3:** Implement. `isDebug` keeps its source, `!!inspector.url()`, computed in `main.ts`. `testConfig` is a `ConfigService` built from a fixture env object, with `isDebug` false.
- [ ] **Step 4:** Run the tests and confirm they pass. Run `pnpm type-check` as well.
- [ ] **Step 5: Hand over for user review** (do not commit). Suggested commit message: `Add zod-validated config service behind legacy Config facade`.

### Task 8: Logger and i18n services

**Files:**
- Create:
  - `src/services/logging/ILogger.ts`, `src/services/logging/ConsolaLogger.ts`
  - `src/services/i18n/II18nService.ts`, `src/services/i18n/I18nService.ts`
  - `src/locales/resources.ts`, `src/locales/i18next.d.ts`, `src/locales/en/common.json` (and the same file for `kr`, `id` and `es`)
  - `tests/unit/services/i18n/I18nService.test.ts`
- Modify: `package.json` (`pnpm add i18next`), `tokens.ts` (`logger`, `i18n`), the `@locales` alias, and the `src/services/index.ts` barrel

**Interfaces:**
- Produces:
  - `interface ILogger { info(message: string, ...args: unknown[]): void; success(...); warn(...); error(...) }`. It delegates to `consola`.
  - `type Translator = (key: string, vars?: Record<string, string | number>) => string`
  - `interface II18nService { translate(language: Language, key: string, vars?): string; createTranslator(namespace: string, language: Language): Translator }`
  - Fallback language is `en`. `resources.ts` statically imports every JSON file, so tsc emits them into `dist`.
  - `i18next.d.ts` declares `CustomTypeOptions.resources` from the `en` imports, so a missing key is a type error.
  - Init is synchronous (`initImmediate: false`) inside the constructor.

- [ ] **Step 1: Write the failing tests:**
  - `it("translates in the requested language")`
  - `it("falls back to en when the key is missing in kr")`
  - `it("interpolates {{vars}}")`
  - These use a fixture namespace in `common.json` with one key present in all four languages and one present only in `en`.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3:** Run `pnpm build` and check that `dist/locales/en/common.json` exists.
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Add logger and i18next-backed i18n service`.

### Task 9: Mongo connections, repositories base, legacy `DatabaseManager` facade, test Mongo

**Files:**
- Create:
  - `src/database/mongo/MongoConnections.ts`, `src/repositories/index.ts` (barrel)
  - `tests/setup/startTestMongo.ts`, `tests/integration/database/MongoConnections.int.test.ts`
- Modify:
  - `src/database/DatabaseManager.ts`: replace `init()` with `static use(connections: MongoConnections): void`. It builds `ElainaDBCollection`/`AliceDBCollection` over `connections.elainaDb`/`aliceDb`. The connection URIs move into `MongoConnections`.
  - `tokens.ts` (`aliceDb`, `elainaDb`, `officialDb`), the `@repositories` alias
  - `package.json` (`pnpm add -D mongodb-memory-server`)
  - `pnpm-workspace.yaml`: add `mongodb-memory-server: false` under `allowBuilds`
  - CI test job: add an `actions/cache` step for `~/.cache/mongodb-binaries`, keyed `mongodb-binaries-${{ runner.os }}-${{ hashFiles('pnpm-lock.yaml') }}`

**Interfaces:**
- Produces:
  - `class MongoConnections implements AsyncDisposable { static connect(settings: { aliceUri: string; elainaUri: string }): Promise<MongoConnections>; readonly aliceDb: Db; readonly elainaDb: Db }`
    - Clients use `{ ignoreUndefined: true }`.
    - The databases are named `"AliceDB"` and `"ElainaDB"`.
    - If the second connect fails, it closes the first before rethrowing.
  - `static buildUris(env: Environment): { aliceUri: string; elainaUri: string }`. It holds the current URI strings, verbatim.
  - `startTestMongo(): Promise<{ uri: string } & AsyncDisposable>`. It is backed by `MongoMemoryServer.create()`, and disposing it calls `stop({ doCleanup: true })`.

- [ ] **Step 1: Write the failing integration tests:**
  - `it("connects both databases with the fixed names")`
  - `it("closes the first client if the second connection fails")`. Pass an unreachable second URI with a short `serverSelectionTimeoutMS`, then assert the first client is closed (`client.db().command({ ping: 1 })` rejects).
  - `it("dispose closes both clients")`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3:** Run `pnpm type-check`. The legacy call `DatabaseManager.init()` in `Bot.ts` becomes a compile error; Task 19 rewires it. Until then, leave a temporary `DatabaseManager.use(await MongoConnections.connect(MongoConnections.buildUris(Config.env)))` in `Bot.start()`, so the bot still boots after this commit.
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Add MongoConnections and back DatabaseManager with it`.

### Task 10: Scheduler service + cooldown store

**Files:**
- Create: `src/services/scheduling/IScheduler.ts`, `src/services/scheduling/Scheduler.ts`, `src/services/cooldowns/ICooldownStore.ts`, `src/services/cooldowns/CooldownStore.ts`, `tests/unit/services/scheduling/Scheduler.test.ts`, `tests/unit/services/cooldowns/CooldownStore.test.ts`
- Modify:
  - `src/utils/helpers/CommandHelper.ts`: `setCooldown` and `isCooldownActive` delegate to the container's `ICooldownStore`.
  - `src/utils/managers/CacheManager.ts`: remove `activeCommandCooldowns`, and repoint any other reader at the store.
  - `tokens.ts` (`scheduler`, `cooldownStore`)

**Interfaces:**
- Produces:
  - `interface IScheduler extends Disposable { setTimeout(callback: () => void, ms: number): Disposable }`. Each handle clears its own timer. Disposing the scheduler clears every pending timer.
  - `interface ICooldownStore { isActive(key: ChannelCooldownKey | GlobalCooldownKey): boolean; activate(key: ChannelCooldownKey | GlobalCooldownKey, seconds: number): void }`. `activate(key, 0)` and any `seconds <= 0` do nothing, matching today. The key expires after `seconds * 1000` ms.

- [ ] **Step 1: Write the failing tests**, using `vi.useFakeTimers()`:
  - `it("expires a key after the given seconds")`
  - `it("ignores zero and negative durations")`
  - `it("scheduler dispose clears pending timers")`. The callback is not called after `vi.advanceTimersByTime`.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add disposable scheduler and cooldown store`.

### Task 11: Locale service

**Files:**
- Create: `src/services/locale/ILocaleService.ts`, `src/services/locale/LocaleService.ts`, `src/services/locale/ILocalePreferences.ts`, `src/services/locale/CacheLocalePreferences.ts`, `tests/unit/services/locale/LocaleService.test.ts`
- Modify:
  - `src/utils/helpers/CommandHelper.ts`: the `BaseInteraction` branch of `getLocale` delegates to the service. Other overloads stay as they are.
  - `tokens.ts` (`localeService`, `localePreferences`)

**Interfaces:**
- Produces:
  - `interface ILocalePreferences { getChannelLanguage(id: Snowflake): Language | undefined; getGuildLanguage(id: Snowflake): Language | undefined; getUserLanguage(id: Snowflake): Language | undefined }`. It is implemented over `CacheManager.channelLocale`, `guildLocale` and `userLocale`.
  - `interface ILocaleService { getLanguageForInteraction(interaction: BaseInteraction): Language }`
  - It ports `CommandHelper.getLocale`, lines 127–188, without `instanceof`:
    1. If `interaction.channel?.type === ChannelType.DM`, map Discord's locale: `Locale.Korean` → `kr`, `Locale.SpanishES` → `es`, `Locale.Indonesian` → `id`. Otherwise use the user's preference, then `en`.
    2. Otherwise the channel is the thread's parent if `channel?.isThread()`, else `channelId`. Return the channel preference, then the guild preference, then `en`.

- [ ] **Step 1: Write the failing tests:**
  - `it("uses the Discord locale in DMs")`
  - `it("falls back to the user preference in DMs for unmapped locales")`
  - `it("prefers channel over guild in guilds")`
  - `it("uses the parent channel for threads")`
  - `it("works with a plain-object interaction")`. This uses no discord.js classes at all; it is Review Focus groundwork.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add injectable locale service`.

### Task 12: Typed discord.js fakes

**Files:**
- Create:
  - `tests/fakes/fakeUser.ts`, `tests/fakes/fakeMember.ts`, `tests/fakes/fakeChannel.ts`
  - `tests/fakes/fakeInteractions.ts`, which exports `fakeChatInput`, `fakeButton`, `fakeModal`, `fakeUserContextMenu`, `fakeMessageContextMenu`, `fakeAutocomplete`
  - `tests/fakes/index.ts`
  - `tests/unit/fakes/fakeInteractions.test.ts`

**Interfaces:**
- Produces, per spec §5.9, each typed as the real discord.js interaction through one contained cast:
  - `fakeChatInput(o: { commandName: string; subcommand?: string; group?: string; options?: Record<string, string | number | boolean | User | null>; user?: User; member?: GuildMember | null; guildId?: string | null; channel?: FakeChannel | null; locale?: Locale; memberPermissions?: PermissionsString[] }): ChatInputCommandInteraction`
  - `fakeButton({ customId, ... })`, `fakeModal({ customId, fields: Record<string, string> })`, `fakeMessageContextMenu({ commandName, targetMessage })`, `fakeUserContextMenu({ commandName, targetUser })`, `fakeAutocomplete({ commandName, subcommand?, focused: { name, value }, guild? })`
  - Common members are `deferred` and `replied` (both false), `ephemeral: null`, and `inGuild()` = `guildId !== null`. The `is*()` type guards match the kind, and `channelId` comes from the channel.
  - `reply`, `deferReply`, `editReply`, `deferUpdate`, `showModal`, `respond` and `deleteReply` are `vi.fn`s that resolve. `reply` resolves to `{ resource: { message: {} } }`, and `reply`/`deferReply` set `replied`/`deferred`.
  - `options.getString/getInteger/getBoolean/getNumber/getUser(name, required?)` read from `options`. With `required === true` and the value absent, they throw, as discord.js does. `getSubcommand(false)`, `getSubcommandGroup(false)`, `getFocused(true)` and `data` are also supported.
  - The object is wrapped in a `Proxy` that throws `Fake interaction: unexpected access to "<prop>"` for any other property, except `then` and symbols.

- [ ] **Step 1: Write the failing tests:**
  - `it("throws on unexpected property access")`
  - `it("getString(name, true) throws when missing")`
  - `it("reply marks the interaction replied")`
  - `it("inGuild reflects guildId")`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add typed discord.js fakes for tests`.

### Task 13: Interaction responder + legacy `InteractionHelper` facade

**Files:**
- Create: `src/discord/IInteractionResponder.ts`, `src/discord/InteractionResponder.ts`, `src/discord/index.ts` (barrel), `tests/mocks/fakeResponder.ts`, `tests/unit/discord/InteractionResponder.test.ts`
- Modify: `src/utils/helpers/InteractionHelper.ts`, whose four statics delegate to the container's responder. Also `tokens.ts` (`responder`), the `@discord` alias, and the `register.ts` barrel import.

**Interfaces:**
- Produces `interface IInteractionResponder`, whose four methods have exactly the semantics of `InteractionHelper`:
  - `deferReply(i: RepliableInteraction, ephemeral?: boolean, componentsV2?: boolean): Promise<InteractionResponse | void>`
  - `deferUpdate(i: MessageComponentInteraction): Promise<InteractionResponse | void>`
  - `reply(i: RepliableInteraction, options: InteractionEditReplyOptions | InteractionReplyOptions, componentsV2?: boolean): Promise<Message>`
  - `update(i: MessageComponentInteraction, options: InteractionEditReplyOptions | InteractionReplyOptions): Promise<Message>`
  - Plus `showModal(i: ModalRepliableInteraction, modal: ModalBuilder): Promise<void>`
- `fakeResponder()` returns an `IInteractionResponder` whose methods are all `vi.fn`.

- [ ] **Step 1: Write the failing tests:**
  - `it("reply uses editReply once deferred")`
  - `it("reply sets the Ephemeral flag when interaction.ephemeral")`
  - `it("reply defaults components to []")`
  - `it("deferReply is a no-op when already replied")`
  - `it("update omits flags when editing")`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add injectable interaction responder behind InteractionHelper`.

### Task 14: Discord gateway + prompt service

**Files:**
- Create:
  - `src/discord/IDiscordGateway.ts`, `src/discord/DiscordGateway.ts`, `src/discord/IPromptService.ts`, `src/discord/LegacyPromptService.ts`
  - `tests/mocks/fakeGateway.ts`, `tests/mocks/fakePrompt.ts`
  - `tests/unit/discord/DiscordGateway.test.ts`
- Modify: `tokens.ts` (`discordClient`, `discordGateway`, `promptService`)

**Interfaces:**
- Produces:
  - `interface IDiscordGateway { getWebSocketPing(): number; reportError(error: unknown): void }`. These are implemented as `Math.abs(client.ws.ping)` and `client.emit("error", error instanceof Error ? error : new Error(String(error)))`.
  - `interface IPromptService { askForConfirmation(interaction: RepliableInteraction, options: InteractionReplyOptions, allowedUserIds: Snowflake[], durationSeconds: number, language: Language): Promise<boolean> }`
  - `LegacyPromptService` delegates to `MessageButtonCreator.createConfirmation`. Collector ownership and early-exit disposal (§5.11) arrive when the collector logic is ported in a later phase; record this in a class comment.

- [ ] **Step 1: Write the failing tests:**
  - `it("reports non-Error values as Error")`
  - `it("returns the absolute websocket ping")`
  - These use a `{ ws: { ping: -5 }, emit: vi.fn() } as unknown as Bot`.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add Discord gateway and prompt service`.

---

## Part C — Interaction layer

### Task 15: Handler model — interfaces, meta types, decorators

**Files:**
- Create: `src/core/interactions/InteractionKind.ts`, `src/core/interactions/handlers.ts`, `src/core/interactions/meta.ts`, `src/core/interactions/decorators.ts`, `tests/unit/core/interactions/decorators.test.ts`

**Interfaces:**
- Produces:
  - `enum InteractionKind { SlashCommand, SubcommandGroup, Subcommand, UserContextMenu, MessageContextMenu, Button, Modal, Autocomplete }`
  - The meta types:
    - `interface SlashCommandMeta { category: CommandCategory; examples: readonly CommandExample[]; permissions?: Permission[]; cooldown?: number; replyEphemeral?: boolean; instantDeferInDebug?: boolean }`. `CommandExample` is the existing `example[]` element shape.
    - `SubcommandMeta = Pick<SlashCommandMeta, "permissions" | "cooldown" | "replyEphemeral" | "instantDeferInDebug">`
    - `ContextMenuMeta` and `ButtonMeta` are `Pick<…, "cooldown" | "replyEphemeral" | "instantDeferInDebug">`. `ModalMeta` is `Pick<…, "replyEphemeral" | "instantDeferInDebug">`.
  - The handler interfaces:
    - `ISlashCommandHandler { readonly data: SharedNameAndDescription & { toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody }; readonly meta: SlashCommandMeta; run?(i: ChatInputCommandInteraction): Promise<void>; beforeSubcommand?(i: ChatInputCommandInteraction): Promise<boolean> }`
    - `ISubcommandGroupHandler { readonly data: SlashCommandSubcommandGroupBuilder; readonly meta: SubcommandMeta; beforeSubcommand?(i): Promise<boolean> }`
    - `ISubcommandHandler { readonly data: SlashCommandSubcommandBuilder; readonly meta: SubcommandMeta; run(i: ChatInputCommandInteraction): Promise<void> }`
    - `IUserContextMenuHandler` / `IMessageContextMenuHandler { readonly data: ContextMenuCommandBuilder; readonly meta: ContextMenuMeta; run(i: UserContextMenuCommandInteraction | MessageContextMenuCommandInteraction): Promise<void> }`
    - `IButtonHandler { readonly meta: ButtonMeta; run(i: ButtonInteraction): Promise<void> }`
    - `IModalHandler { readonly meta: ModalMeta; run(i: ModalSubmitInteraction): Promise<void> }`
    - `IAutocompleteHandler { run(i: AutocompleteInteraction): Promise<void> }`
  - The decorators `SlashCommandHandler()`, `SubcommandGroupHandler()`, `SubcommandHandler()`, `UserContextMenuHandler()`, `MessageContextMenuHandler()`, `ButtonHandler()`, `ModalHandler()` and `AutocompleteHandler()` are class decorators with no arguments. Each sets `Reflect` metadata `"mahiru:interactionKind"` and applies `injectable()`.
  - `getInteractionKind(value: unknown): InteractionKind | undefined` returns `undefined` for non-classes and undecorated classes.

- [ ] **Step 1: Write the failing tests:**
  - `it("records the kind on decorated classes")`, one case per decorator
  - `it("returns undefined for legacy module exports and plain functions")`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add class-based interaction handler model`.

### Task 16: Loader + registry (both worlds), legacy projection, `/deploy` support

**Files:**
- Create:
  - `src/core/interactions/routing.ts`, `src/core/interactions/InteractionLoader.ts`, `src/core/interactions/IInteractionRegistry.ts`, `src/core/interactions/InteractionRegistry.ts`, `src/core/interactions/ResolvedTarget.ts`
  - `tests/unit/core/interactions/routing.test.ts`, `tests/unit/core/interactions/InteractionRegistry.test.ts`, `tests/integration/core/interactions/realTree.int.test.ts`
- Modify:
  - `src/core/Bot.ts`: delete every `load*` method. `client.interactions` stays, populated by the loader.
  - `src/interactions/commands/Bot Creators/deploy/deploy.ts`: if `registry.getApplicationCommandJSON(name, type)` returns data, send it; otherwise keep today's path.
  - `tokens.ts` (`interactionRegistry`)

**Interfaces:**
- Consumes: the Task 15 interfaces, decorators and `getInteractionKind`.
- Produces:
  - `resolveCustomIdRoute(customId: string): string` returns `customId.split("#")[0]`.
  - `buildSubcommandKey(command: string, group: string | null, sub: string | null): string` returns `[command, group, sub].filter(Boolean).join("-")`, the existing file-naming convention.
  - `InteractionLoader.load(root: string, client: Bot, container: DependencyContainer, registry: InteractionRegistry): Promise<void>`
    - It walks the same folders as today's `Bot.ts` loaders. For each `.js` module it checks the exports with `getInteractionKind`.
    - A **new-model class** is registered with `container.registerSingleton(cls)`, resolved, and added to the registry under its path-derived key. Context menus are keyed by `data.name`; buttons and modals by file name; commands by folder name; subcommands and groups by file name.
    - A **legacy module** is stored into `client.interactions` exactly as today.
  - `InteractionRegistry` implements `IInteractionRegistry`:
    - `resolve(interaction: BaseInteraction): ResolvedTarget | undefined` covers slash, context menu, button and modal. It checks new-model entries first, then legacy entries in `client.interactions`.
    - `resolveAutocomplete(interaction: AutocompleteInteraction): ((i: AutocompleteInteraction) => Promise<void>) | undefined`
    - `getApplicationCommandJSON(name: string, type: ApplicationCommandType): RESTPostAPIApplicationCommandsJSONBody | undefined`. For a slash command, this is the parent builder JSON with group and subcommand builder JSON attached in folder order.
    - `validate(): string[]` returns the list of errors (see Step 1).
    - `projectIntoLegacy(client: Bot): void` puts `SlashCommand`-shaped descriptors for migrated commands into `client.interactions.chatInput`: `{ category, config: { name, description, options: [], example, permissions, … }, run: () => throw }`. `/help`, the help and deploy autocompletes, and `settings` keep working untouched.
  - `interface ResolvedTarget`:
    - `kind: InteractionKind` and `logName: string`
    - `topLevelPermissions?: Permission[]`
    - `cooldownSeconds: number`: the maximum over the chain's `meta.cooldown`
    - `replyEphemeral: boolean`: any meta in the chain
    - `instantDeferInDebug: boolean`: true when every meta in the chain is `!== false`
    - `run(interaction): Promise<void>`
    - `subcommand` and `group` keys exist for slash only.
  - For a **legacy slash command**, the chain is read the way `CommandHelper.getSlashSubcommand` and `getSlashSubcommandGroup` read it, and `run` calls `command.run(client, i)`.
  - For a **new slash command**, `run` walks the chain in this order:
    1. parent `beforeSubcommand`
    2. group permission check (same reject message and `ephemeral = true` as `CommandHelper.runSlashSubOrGroup`)
    3. group `beforeSubcommand`
    4. subcommand permission check
    5. `subcommand.run`

    A command with no subcommands calls `command.run`.

- [ ] **Step 1: Write the failing tests:**
  - `routing.test.ts`: `resolveCustomIdRoute("createSupportTicket")` is `"createSupportTicket"`; `resolveCustomIdRoute("x#a#b")` is `"x"`; `buildSubcommandKey("pool","leaderboard","view")` is `"pool-leaderboard-view"`.
  - `InteractionRegistry.test.ts`, using small decorated handler classes defined inside the test:
    - `it("rejects a builder name that differs from its folder")`
    - `it("rejects a subcommand without a parent")`
    - `it("rejects a tree mixing legacy and new handlers")`
    - `it("rejects a command with subcommands that also defines run")`
    - `it("merges meta: max cooldown, any ephemeral, all instantDefer")`
    - `it("new chain stops when beforeSubcommand returns false")`
    - `it("assembles subcommand builders into the parent JSON")`
  - `realTree.int.test.ts`: build `dist` once in `beforeAll` (`pnpm build`). Load `dist/interactions` with a stub client, and expect `registry.validate()` to equal `[]`.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3:** Run `pnpm type-check`. The callers of `Bot`'s `load*` methods are rewired in Task 19; until then, `Bot.start()` calls `InteractionLoader.load` directly.
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Add interaction loader and registry for legacy and class handlers`.

### Task 17: Pipeline steps (characterising today's dispatchers)

**Files:**
- Create:
  - `src/core/interactions/pipeline/InteractionContext.ts`, `src/core/interactions/pipeline/IPipelineStep.ts`
  - `src/core/interactions/pipeline/steps/`: `DebugGateStep.ts`, `NotFoundStep.ts`, `MaintenanceStep.ts`, `PermissionStep.ts`, `CooldownStep.ts`, `UsageLogStep.ts`, `EphemeralStep.ts`, `InstantDeferStep.ts`, `RunStep.ts`
  - `src/locales/<lang>/interactionPipeline.json` (all four languages)
  - `tests/unit/core/interactions/pipeline/steps/*.test.ts`, one file per step
- Modify: `src/locales/resources.ts`

**Interfaces:**
- Consumes: `ResolvedTarget` (Task 16), `ICooldownStore`, `IConfigService`, `ILocaleService`, `IInteractionResponder`, `IDiscordGateway`, `II18nService` and `ILogger`.
- Produces:
  - `interface InteractionContext { readonly interaction: Exclude<RepliableInteraction, AutocompleteInteraction>; readonly kind: InteractionKind; readonly target: ResolvedTarget | undefined; readonly language: Language; readonly isOwner: boolean; readonly translate: Translator }`
  - `interface IPipelineStep { readonly kinds: ReadonlySet<InteractionKind>; execute(context: InteractionContext): Promise<"continue" | "stop"> }`
  - Each step is `@Injectable`, and the whole set is registered under the multi-token `dependencyTokens.pipelineSteps`.
  - The steps run in a fixed order, exported as `pipelineStepOrder`. Their behaviour is ported line by line from `runCommand.ts`, `runButton.ts`, `runContextMenu.ts` and `runModalSubmit.ts` in git history.
  - **Gate rejections** call `interaction.reply({ content: MessageCreator.createReject(...), flags: MessageFlags.Ephemeral })` directly, as today.

  | Step | Kinds | Behaviour |
  |---|---|---|
  | DebugGate | all four | `isDebug && !isOwner`: reject with `debugModeActive` |
  | NotFound | all four | no `target`: reject with `commandNotFound` |
  | Maintenance | all four | `maintenance && !isOwner`: reject with `maintenanceMode`, formatted with `maintenanceReason` |
  | Permission | slash only | `topLevelPermissions` not fulfilled (`CommandHelper.userFulfillsCommandPermission`): reject with `noPermissionReject` and `requiredPermissions` |
  | Cooldown | slash, button, context menus; skipped for the owner | slash: channel and global key algorithm verbatim from `runCommand.ts:96-148`, including the guild, channel and global `CommandUtilManager` maxima; button and context menus: `${user}:${name}` for `max(cooldownSeconds, CommandUtilManager.globalCommandCooldown)`; active key: reject with `commandInCooldown` |
  | UsageLog | all four | prefixes `Slash`, `Button`, `Context Menu`, `Modal`; slash appends group, sub, and options as in `runCommand.ts:150-195` |
  | Ephemeral | all four | slash: `inGuild() && (replyEphemeral || maintenance || !CommandHelper.isCommandEnabled(i))`; others: `replyEphemeral || maintenance` |
  | InstantDefer | all four | `isDebug && instantDeferInDebug`: `responder.deferReply(i)` |
  | Run | all four | `await target.run(i)`; on throw, `responder.reply(i, { content: reject(commandExecutionFailed) })` then `gateway.reportError(e)` |

  - **Strings:** port `RunCommandLocalization`, `RunButtonLocalization`, `RunContextMenuLocalization` and `RunModalSubmitLocalization` (all four languages), plus `requiredPermissions` and `ConstantsLocalization.noPermissionReject`, into `interactionPipeline.json`.
    - Where per-kind texts differ, use keys like `commandNotFound.button`.
    - Convert `%s` to `{{reason}}` or `{{permissions}}`.
    - The step that renders a string passes the same values the old code formatted in.

- [ ] **Step 1: Write the failing tests**, at least these per step. They use `fakeChatInput`/`fakeButton`/`fakeModal`/`fakeMessageContextMenu`, `fakeResponder` and a real `CooldownStore` with fake timers.
  - DebugGate: `"rejects non-owners in debug"`, `"lets owners through in debug"`, `"passes everyone outside debug"`
  - NotFound: `"rejects with commandNotFound when no target"`
  - Maintenance: `"rejects non-owners with the reason"`, `"lets owners through"`
  - Permission:
    - `"rejects a guild member lacking a permission"`
    - `"rejects a non-owner in DMs for any permission"` (Review Focus 3)
    - `"BotOwner permission admits only owners"`
    - `"Special admits everyone"`
  - Cooldown:
    - `"rejects while the global key is active"`
    - `"sets the channel key when the channel cooldown is larger"`
    - `"sets the global key when global ≥ channel and a global cooldown exists"`
    - `"a disabled command (-1) adds no cooldown"`
    - `"owner bypasses"`
    - `"modal has no cooldown"`
  - UsageLog: `"slash log line includes group, sub and options"` (exact string), `"button log line uses (DM)"`
  - Ephemeral:
    - `"never ephemeral in DMs for slash"` (Review Focus 3)
    - `"disabled command forces ephemeral in guilds"`
    - `"maintenance forces ephemeral"`
  - InstantDefer: `"defers in debug unless any meta opts out"`
  - Run: `"on throw replies commandExecutionFailed and reports the error"`
- [ ] **Step 2:** Run `pnpm vitest run tests/unit/core/interactions/pipeline` and confirm FAIL. Then implement, and confirm PASS.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Add interaction pipeline steps ported from runX dispatchers`.

### Task 18: Dispatcher; delete the five `runX.ts` utilities

**Files:**
- Create: `src/core/interactions/InteractionDispatcher.ts`, `tests/unit/core/interactions/InteractionDispatcher.test.ts`
- Modify: `src/events/interactionCreate/interactionCreate.ts`, which calls `dispatcher.dispatch(interaction)` instead of `EventHelper.runUtilities`. Also `tokens.ts` (`interactionDispatcher`).
- Delete: `src/events/interactionCreate/utils/{runCommand,runButton,runContextMenu,runModalSubmit,runAutocomplete}.ts` and their five `src/localization/events/interactionCreate/*` folders.

**Interfaces:**
- Produces: `InteractionDispatcher.dispatch(interaction: BaseInteraction): Promise<void>`. It never rejects.
  - **Autocomplete:** call `registry.resolveAutocomplete`. If there is none, call `interaction.respond([])`. Errors go to `gateway.reportError`.
  - **Other kinds:**
    1. Build the context: `language` from `localeService.getLanguageForInteraction`, `isOwner` from `config.botOwners`, and `translate` from `i18n.createTranslator("interactionPipeline", language)`.
    2. Run `pipelineStepOrder`, filtered by `kinds`, until a step returns `"stop"`.
    3. The whole body sits in `try/catch`, and any error goes to `gateway.reportError`.
  - Unknown interaction kinds are ignored.

- [ ] **Step 1: Write the failing tests:**
  - `it("stops at the first step that returns stop")`
  - `it("skips steps whose kinds exclude the interaction")`
  - `it("reports, and does not reject, when a gate reply throws Unknown interaction")`. Make the fake's `reply` reject with `Object.assign(new Error("Unknown interaction"), { code: 10062 })`, then assert `gateway.reportError` was called and `dispatch` resolved. This covers Review Focus 2.
  - `it("autocomplete without a handler responds []")`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3:** Delete the utilities and their localizations. Run `pnpm type-check && pnpm lint && pnpm test`.
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Route all interactions through the dispatcher; remove runX utilities`.

### Task 19: Bootstrap, slim `Bot`, graceful shutdown

**Files:**
- Create: `src/core/EventLoader.ts`, `src/core/shutdown.ts`, `tests/unit/core/shutdown.test.ts`
- Modify:
  - `src/main.ts`: the bootstrap sequence below.
  - `src/core/Bot.ts`: keep only the constructor, `login`, `registerDeployCommands` (now using `registry.getApplicationCommandJSON` for `deploy`/`undeploy` when they are migrated, otherwise legacy) and `[Symbol.asyncDispose]` (`await this.destroy()`). Move `loadEvents` to `EventLoader`.
  - `src/utils/base/Manager.ts`: `Manager.init(client)` is still called with the same client.

**Interfaces:**
- Produces: `createShutdownHandler(options: { resources: AsyncDisposable; timeoutMs?: number; exit?: (code: number) => void; logger: ILogger }): (signal: string) => void`.
  - The default `timeoutMs` is 10_000.
  - It ignores repeated signals once shutdown has started.
  - It force-exits with code 1 after the timeout, and exits with 0 after a clean dispose.
- `main.ts` order (§5.10):
  1. `import "./environment"` and `import "reflect-metadata"`
  2. Build the config: `parseEnvironment(process.env, !!url())`, logging each warning.
  3. Set the osu! API keys.
  4. `await using`-style ownership via `const resources = new AsyncDisposableStack()`:
     - `resources.use(await MongoConnections.connect(...))`
     - `resources.defer(() => officialPool.end())`
     - `const bot = resources.use(new Bot())`
  5. `registerDependencies(getContainer(), { config, discordClient: bot, aliceDb, elainaDb, officialDb: officialPool })` and `DatabaseManager.use(connections)`.
  6. Run `resources.use(getContainer().resolve(dependencyTokens.scheduler))`, then the i18n resolve, `LocaleHelper.loadLocales()` and `AnniversaryTriviaManager.init()`.
  7. Load the interactions (`InteractionLoader.load`), then `registry.validate()`. If it reports errors, log them all and exit with code 1. Then call `registry.projectIntoLegacy(bot)`. Then `EventLoader.load(bot)`.
  8. `await bot.login(config.botToken)`
  9. Run `initUtils` (unchanged), then `registerDeployCommands`.
  10. `process.once("SIGINT"/"SIGTERM", handler)`, where the handler disposes `resources`.

- [ ] **Step 1: Write the failing tests:**
  - `it("disposes resources and exits 0")`
  - `it("ignores a second signal while shutting down")` (Review Focus 5)
  - `it("force-exits 1 when dispose hangs past the timeout")`. This uses fake timers and a never-resolving dispose; it also covers Review Focus 5.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Manual smoke test**
  - Run `pnpm build && node --inspect dist/main.js` (debug mode).
  - Expected: the bot logs in, `/ping` and a legacy command such as `/help` both respond, and Ctrl+C logs the shutdown and exits within 10 seconds.
  - Record the result in the task's commit message body.
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Rewrite bootstrap with DI wiring and graceful shutdown`.

---

## Part D — Reference handlers

Each handler is migrated in place: the new class replaces the legacy module in the same folder, under the same file name. Each handler test resolves the handler from `createTestContainer({ overrides })` with fakes, so no handler test uses a real `Db`.

### Task 20: `ping`

**Files:**
- Modify: `src/interactions/commands/General/ping/ping.ts`, rewritten as a class
- Create:
  - `src/services/ping/IPingService.ts`, `src/services/ping/PingService.ts`
  - `src/repositories/IDatabaseHealthRepository.ts`, `src/repositories/DatabaseHealthRepository.ts`
  - `src/services/droid/IDroidServerHealthClient.ts`, `src/services/droid/DroidServerHealthClient.ts`
  - `src/locales/<lang>/ping.json`
  - `tests/unit/services/ping/PingService.test.ts`, `tests/unit/interactions/commands/General/ping.test.ts`, `tests/integration/repositories/DatabaseHealthRepository.int.test.ts`
- Delete: `src/localization/interactions/commands/General/ping/`

**Interfaces:**
- Produces:
  - `IDatabaseHealthRepository { pingElainaDb(): Promise<void>; pingAliceDb(): Promise<void> }`. Each runs `db.command({ ping: 1 })`.
  - `IDroidServerHealthClient { ping(): Promise<void> }`. It sends `new DroidAPIRequestBuilder().setRequireAPIkey(false).setEndpoint("time.php")`.
  - `IPingService { measureLatencies(): Promise<{ discordWs: number; droidServer: number; elainaDb: number; aliceDb: number }> }`. It runs the three timings in parallel with `HelperFunctions.getFunctionExecutionTime` and rounds them. `discordWs` comes from `gateway.getWebSocketPing()`.
  - `@SlashCommandHandler() class PingCommand implements ISlashCommandHandler`
    - `data = new SlashCommandBuilder().setName("ping").setDescription("Pong!")`
    - `meta = { category: CommandCategory.general, examples: [{ command: "ping", description: "will give my websocket ping to Discord." }] }`
    - `run` defers, measures, and replies with the same embed fields and accept message as today, using `ping.json` keys `pong`, `discordWs`, `droidServer`, `elainaDb` and `aliceDb`, ported verbatim from the four `Ping*Translation` files.

- [ ] **Step 1: Write the failing tests:**
  - `PingService`: `"returns rounded timings for all three backends"`, using fake repo and client methods that resolve after fake delays.
  - `ping` handler: `"defers then replies with four embed fields in the user's language"`. Use `fakeChatInput({ commandName: "ping", locale: Locale.Indonesian, channel: DM })` and assert the field names equal the `id` strings.
  - Integration: `"pings both databases"` against `startTestMongo`.
  - Builder equivalence: `"builder JSON matches the legacy config"`. `new PingCommand(...).data.toJSON()` has `name: "ping"`, `description: "Pong!"` and `options: []`.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Migrate ping to the class-based handler model`.

### Task 21: `booster` tree (5 subcommands + autocomplete)

**Files:**
- Modify, each rewritten as a class:
  - `src/interactions/commands/Tools/booster/booster.ts`
  - `src/interactions/commands/Tools/booster/subcommands/booster-claim.ts`, `booster-color.ts`, `booster-icon.ts`, `booster-name.ts`, `booster-remove.ts`
  - `src/interactions/autocomplete/Tools/booster/booster.ts`
- Create:
  - `src/repositories/IBoosterRoleRepository.ts`, `src/repositories/BoosterRoleRepository.ts`
  - `src/services/booster/IBoosterRoleService.ts`, `src/services/booster/BoosterRoleService.ts`
  - `tests/integration/repositories/BoosterRoleRepository.int.test.ts`, `tests/unit/services/booster/BoosterRoleService.test.ts`
  - `tests/unit/interactions/commands/Tools/booster/*.test.ts` (one per subcommand, plus one for autocomplete)

**Interfaces:**
- Produces:
  - `IBoosterRoleRepository { findByDiscordId(discordId: Snowflake): Promise<DatabaseBoosterRole | null>; countRoles(): Promise<number>; insertRole(role: DatabaseBoosterRole): Promise<void>; deleteByDiscordId(discordId: Snowflake): Promise<void> }`. It works over `aliceDb.collection("boosterrole")` and returns plain documents.
  - `IBoosterRoleService`:
    - `checkClaim(input: { hasServerBoosterRole: boolean; isBoosting: boolean; discordId: Snowflake }): Promise<"noServerRole" | "notBoosting" | "alreadyClaimed" | "limitReached" | "ok">`. The checks run in that order, and the limit is `count >= 20`.
    - `recordClaim(discordId, roleId): Promise<void>`
    - `getOwnedRoleId(discordId): Promise<Snowflake | null>`
    - `removeRecord(discordId): Promise<void>`
    - `validateColor(type: RoleColorType, primary: string | null, secondary: string | null, hasEnhancedColors: boolean): ColorValidation`. `ColorValidation` is a union of the reject reasons in `booster-color.ts`, or `{ ok: true; colors }`.
  - **Commands:**
    - `BoosterCommand` is `data = new SlashCommandBuilder().setName("booster").setDescription("Manages booster roles.").setIntegrationTypes(ApplicationIntegrationType.GuildInstall)` with `meta = { category: CommandCategory.tools, examples: [], replyEphemeral: true }` and no `run`.
    - Each subcommand class owns a `SlashCommandSubcommandBuilder` whose name, description, options, choices, `maxLength` and `autocomplete` copy the current `config.options` entry exactly.
    - `claim` has `meta.cooldown` 10.
    - Discord object operations (`guild.roles.create/fetch`, `role.setName/setColors/setIcon/delete`, `member.roles.add`) stay in the handlers, on the interaction's own objects. Decisions go through `IBoosterRoleService`.
    - All user-facing strings stay verbatim. booster has no localization today, so no i18n is added.
  - **Behaviour fix (spec anti-goal exception, call it out in the PR):** `booster-color` replies "Enhanced Role Colors not enabled" for gradient and holographic but then carries on and calls `setColors`. The migrated handler `return`s after that reply.
  - `BoosterAutocomplete` keeps today's behaviour: up to 25 emojis whose names include the focused value, case-insensitively, as `{ name, value: id }`. It only responds when `focused.name === "emoji"`.

- [ ] **Step 1: Write the failing tests:**
  - Repository integration: `"insert, find, count, delete round-trip"`
  - Service:
    - one test per `checkClaim` outcome, plus `"checks run in order"` (`alreadyClaimed` wins over `limitReached`)
    - one test per `validateColor` reject reason, plus the ok cases for solid, gradient and holographic (using `Constants.HolographicStyle`)
  - Handlers:
    - claim: `"creates the role above the server booster role, records it, adds it, and replies with success"`
    - name: `"replies not found when the role was deleted"`
    - remove: `"deletes the role and the record"`
    - color: `"stops after the Enhanced Role Colors rejection"` (the fix)
    - icon: `"rejects without RoleIcons feature"`
  - Autocomplete: `"filters emojis case-insensitively and caps at 25"`
  - Builder equivalence: `"assembled booster JSON matches the legacy options"`. Compare `registry.getApplicationCommandJSON("booster", ChatInput)` with a snapshot of the legacy `config.options`, converted to API JSON by hand in the test fixture.
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3:** Run `pnpm vitest run tests/integration/core/interactions/realTree.int.test.ts`. Expect PASS: the tree validates with booster migrated as a whole.
- [ ] **Step 4: Hand over for user review** (do not commit). Suggested commit message: `Migrate booster command tree to class-based handlers`.

### Task 22: `createSupportTicket` button + `ticket-create` modal

**Files:**
- Modify, each rewritten as a class: `src/interactions/buttons/Support Ticket/createSupportTicket.ts`, `src/interactions/modals/Support Ticket/ticket-create.ts`
- Create:
  - `src/services/tickets/ISupportTicketService.ts`, `src/services/tickets/LegacySupportTicketService.ts`
  - `src/locales/<lang>/createSupportTicket.json`, `src/locales/<lang>/ticketCreate.json`
  - `tests/unit/interactions/buttons/createSupportTicket.test.ts`, `tests/unit/interactions/modals/ticketCreate.test.ts`
- Delete: the two matching `src/localization/interactions/...` folders

**Interfaces:**
- Produces:
  - `ISupportTicketService { create(authorId: Snowflake, title: string, description: string, language: Language): Promise<OperationResult> }`. `LegacySupportTicketService` delegates to `SupportTicket.create(authorId, title, description, undefined, undefined, language)`. It is a transitional adapter; say so in a class comment.
  - **Button:** `@ButtonHandler() class CreateSupportTicketButton` with `meta = { cooldown: 300, instantDeferInDebug: false }`. `run` builds the same `ModalBuilder`: customId `"ticket-create"`, a `title` input (short, required, max 100) and a `description` input (paragraph, required, max 1500). It calls `responder.showModal`.
  - **Modal:** `@ModalHandler() class TicketCreateModal` with `meta = { replyEphemeral: true }`. `run` defers, reads the `title` and `description` fields, calls the service, and replies with `createTicketFailed` (with title and description) or `createTicketSuccess`.

- [ ] **Step 1: Write the failing tests:**
  - Button: `"shows the ticket-create modal with localized title and two inputs"`. Assert the `showModal` argument's `toJSON()`: custom_id, title text, and component max lengths 100 and 1500.
  - Modal: `"replies success when the service succeeds"`, `"replies failure with the title and description"`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Migrate support ticket creation button and modal`.

### Task 23: `View Beatmap Leaderboard` message context menu

**Files:**
- Modify: `src/interactions/contextmenus/message/viewBeatmapLeaderboard.ts`, rewritten as a class
- Create:
  - `src/services/beatmaps/IBeatmapLookupService.ts`, `src/services/beatmaps/LegacyBeatmapLookupService.ts`
  - `src/discord/IBeatmapLeaderboardPresenter.ts`, `src/discord/LegacyBeatmapLeaderboardPresenter.ts`
  - `src/locales/<lang>/viewBeatmapLeaderboard.json`
  - `tests/unit/interactions/contextmenus/viewBeatmapLeaderboard.test.ts`
- Delete: the matching `src/localization/...` folder

**Interfaces:**
- Produces:
  - `IBeatmapLookupService { getBeatmapIdFromMessage(message: Message): number | null; getBeatmapHash(beatmapId: number): Promise<string | null> }`. It delegates to `BeatmapManager.getBeatmapIDFromMessage` and `BeatmapManager.getBeatmap(id, { checkFile: false })?.hash`.
  - `IBeatmapLeaderboardPresenter { showLeaderboard(interaction: RepliableInteraction, hash: string): Promise<void> }`. It delegates to `ScoreDisplayHelper.showBeatmapLeaderboard(interaction, hash, 1, undefined, false)`.
  - `@MessageContextMenuHandler() class ViewBeatmapLeaderboardContextMenu`
    - `data = new ContextMenuCommandBuilder().setName("View Beatmap Leaderboard").setType(ApplicationCommandType.Message)`
    - `meta = { replyEphemeral: true }`

- [ ] **Step 1: Write the failing tests:**
  - `"replies beatmapNotFound when the message has no beatmap"`
  - `"replies beatmapNotFound when the beatmap lookup fails"`
  - `"shows the leaderboard for the found hash"`
- [ ] **Step 2:** Run the tests and confirm they fail. Then implement, and confirm they pass.
- [ ] **Step 3: Hand over for user review** (do not commit). Suggested commit message: `Migrate View Beatmap Leaderboard context menu`.

### Task 24: Final verification

- [ ] **Step 1:** Run `pnpm type-check && pnpm lint && pnpm format --check && pnpm test && pnpm build`. Everything must pass.
- [ ] **Step 2:** Check that the user's private reference project is never named. Its name is in the session memory, not in this repo. A `git grep -n -i` for its name, and its hyphen-less variant, must print nothing.
- [ ] **Step 3: Debug smoke test** (`node --inspect dist/main.js` on the debug bot):
  - `/ping`, every `/booster` subcommand, emoji autocomplete on `/booster icon`, the support ticket button and modal, and the context menu on a beatmap message all behave as before.
  - A legacy command with subcommands (`/clan …`), a legacy button, and `/help` listing `booster` and `ping` also behave as before.
  - `/deploy booster` deploys the assembled JSON.
  - Ctrl+C shuts down cleanly.
- [ ] **Step 4:** Report the results. Do not push or open a PR unless the user asks.
