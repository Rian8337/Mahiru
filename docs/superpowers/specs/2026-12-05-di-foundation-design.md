# DI Foundation & Interaction Layer (Phase 1) — Design

Date: 2026-12-05
Status: Approved (2026-12-05)

## 1. Intent

Mahiru is hard to maintain and nearly impossible to unit-test. Business logic is interleaved with
discord.js calls and reaches static globals directly (`DatabaseManager.*` in 282 files,
57 `extends Manager` static classes, `Config.*` 151 times, raw `process.env`). Nothing can be
substituted in a test.

The goal of the overall migration is to **separate the Discord layer from business logic**, wire
dependencies through a DI container (tsyringe), and adopt mature libraries where hand-rolled code
exists today. The migration is incremental: the bot keeps running and shipping throughout.

**Phase 1** (this document) lays the foundation and proves it end-to-end: the container, config,
i18n, a new handler model for *every* interaction kind, a single interaction pipeline, test
infrastructure for faking discord.js, and bridges so legacy code keeps working unchanged. One
handler of each kind is migrated as the reference example.

## 2. Goals, non-goals, anti-goals

### Goals

1. tsyringe DI container following the `dependencies/` pattern (see §5.1)
   (`container.ts`, `decorator.ts`, `register.ts`, `tokens.ts`).
2. A class-based, injectable handler model covering **all** interaction kinds: slash command,
   subcommand group, subcommand, user context menu, message context menu, button, modal submit,
   autocomplete.
3. Command and context-menu definitions come from **discord.js builders**, not hand-typed
   `ApplicationCommandData`.
4. The **folder-per-command layout remains the router** (path decides name and parent/child
   relationship), Next.js-style.
5. One interaction pipeline replaces the duplicated gating logic in the five `runX.ts` event
   utilities.
6. Handlers touch Discord only through injected services (responder, prompt, gateway), so tests
   fake inputs with lightweight typed builders and assert on service calls.
7. zod-validated config service; i18next wired for new handlers.
8. Tooling upgrade (see §5.0): oxfmt, oxlint (type-aware), TypeScript 7, tsc-alias instead of
   `module-alias`, dependency updates.
9. Reference migrations, each with tests: `ping`, one command with subcommands (and ideally a
   subcommand group), one button, one modal, one context menu, one autocomplete handler.
10. Legacy handlers continue to work with zero changes in behaviour. Mechanical import or format
    rewrites from §5.0 are allowed.

### Non-goals (later phases)

- Migrating the remaining ~340 interaction handlers.
- Converting collection managers into repositories, beyond what the reference handlers need.
- Converting the 57 static managers into services, beyond what the reference handlers need.
- Migrating event utilities (non-interaction events) to the new model.
- Converting the 523 legacy localization files to i18next.
- Replacing consola.
- Bundling, including tsdown (see §5.0).
- Converting the project to ESM.

### Anti-goals (failure even if it "works")

- Any behaviour change visible to users of legacy handlers: gating order, cooldown semantics,
  ephemeral rules, logs, or error replies.
- Two live instances of shared state, such as two Mongo connections, two cooldown maps, or two
  `CommandUtilManager` views, because legacy and DI code were wired separately.
- A handler abstraction that re-implements discord.js (embeds, components, and so on). Handlers
  still use discord.js types and builders. Only *side effects* go through services.
- Tests that need a real `Client`, gateway connection, or database.
- Command names stated twice, in the folder and in the builder, without validation.

## 3. Current state (relevant facts)

- `src/core/Bot.ts` (598 lines) extends `Client<true>`, loads every interaction kind by `readdir`
  plus `import()` into `client.interactions` (a `BotInteractions` of `Collection`s), and loads events
  and event utilities. `Manager.init(this)` makes the client statically available to every manager
  and helper.
- Interaction dispatch: `events/interactionCreate/interactionCreate.ts` runs every utility in
  `events/interactionCreate/utils/`: `runCommand`, `runButton`, `runModalSubmit`, `runContextMenu`,
  `runAutocomplete` (~640 lines in total). Each repeats debug gate, bot-owner bypass, maintenance,
  cooldown (global, guild, channel via `CommandUtilManager`), permission check, usage log, sets
  `interaction.ephemeral` (an augmentation), instant defer in debug, then `run` with an error reply
  and `client.emit("error")`.
- Handler contracts (`src/structures/core/`): modules export `run(client, interaction)` and `config`.
  Slash `config` carries `name`, `description`, `options: ApplicationCommandOptionData[]`,
  `example[]`, `permissions?: Permission[]` (`PermissionsString | "BotOwner" | "Special"`),
  `contexts`, `integrationTypes`, `cooldown`, `replyEphemeral`, `instantDeferInDebug`. Plus
  `category: CommandCategory`.
- Layout:
  - `interactions/commands/<Category>/<cmd>/<cmd>.ts`
  - `.../<cmd>/subcommandGroups/<cmd>-<group>/<cmd>-<group>.ts`
  - `.../<cmd>/subcommands/<cmd>-<sub>.ts` and `.../<cmd>-<group>/subcommands/<cmd>-<group>-<sub>.ts`
  - Autocomplete mirrors the commands layout.
  - Buttons and modals: `interactions/{buttons,modals}/<Category>/<name>.ts`. They are routed by
    `customId.split("#")[0] === <name>`.
  - Context menus: `interactions/contextmenus/{user,message}/<file>.ts`, keyed by `config.name`.
- Parent commands and groups **explicitly delegate**, via
  `CommandHelper.runSlashSubcommandOrGroup(interaction)`. 51 parents do this, and some run real
  logic first (`match.ts`, 33 lines). Three call `runSlashSubcommandNotFromInteraction`, which
  prompts with a select menu and runs a subcommand with a `StringSelectMenuInteraction`.
- Registry consumers outside `Bot.ts`: `/deploy` (builds `ApplicationCommandData` from config and
  derives `defaultMemberPermissions`), `/help` (category, examples), `settings-command-*`,
  `match-start`, `AutocompleteHelper`, `CommandHelper`.
- Command registration with Discord is manual. The owner runs `/deploy <name>`. `Bot.ts` only
  auto-registers `deploy` and `undeploy` when they are missing.
- Output funnels through static helpers. `InteractionHelper` is used 1,191 times, and only 3 handlers
  call `interaction.reply` directly. Confirmations and pagination go through
  `MessageButtonCreator` / `SelectMenuCreator` collectors (85 files).
- Localization: `Localization<T>` subclasses per handler, languages `en | kr | id | es`, fallback to
  `en`. The language comes from `CommandHelper.getLocale(...)`, which looks up user, channel, or
  guild preferences in the DB.
- Config: `Config` is static (`isDebug` from `inspector.url()`, mutable `maintenance` and
  `maintenanceReason`, owner IDs, lists). Env vars are declared in `src/globals.d.ts`.
- Tooling: TypeScript 5.9, CommonJS, `module-alias` with tsconfig `paths`, Vitest 5 (tests sit
  next to sources as `src/**/*.test.ts`), ESLint strict type-checked, CI runs type-check and
  tests on Node 24.

## 4. Approaches considered

### A. Fake discord.js objects only, no structural change

Test helpers cast partial objects to discord.js interaction types, and handlers stay as they are.
*Trade-off:* cheapest, but every test fakes the internals of `InteractionHelper` and collectors.
Prompt flows are effectively untestable, and fakes silently drift from discord.js behaviour.

### B. Full abstraction: handlers never see discord.js

Handlers receive a bot-owned `CommandContext` with typed options and a responder.
*Trade-off:* maximum isolation, but every handler is rewritten, and embeds, components, and modals
need a parallel API that mirrors discord.js.

### C. Hybrid: discord.js types in, side effects through injected services (**chosen**)

Handlers receive real discord.js interaction types and build replies with discord.js builders.
Every side effect goes through an injected service: replying, prompting, looking up Discord
entities, the database, config, and i18n. Business logic lives in services that take plain data.
Tests build inputs with small typed fakes and assert on mocked services.
*Chosen because* it separates the Discord layer from business logic (the user's stated goal),
keeps migrations of existing handlers mostly mechanical (`InteractionHelper.reply(i, …)` becomes
`this.responder.reply(i, …)`), and makes collector-based flows testable.

## 5. Design

### 5.0 Tooling upgrade (first, before any DI work)

Land the tooling upgrade as **separate commits at the start of phase 1**, so formatting and import
rewrites never share a diff with logic changes. The relevant settings are spelled out below.

1. **TypeScript 7.**
   - TS 7 removes `baseUrl` and the `node10` resolution that `module: commonjs` implies today.
   - Rewrite the 589 bare `baseUrl` imports (406 files), for example
     `"structures/core/SlashCommand"`, to the existing `@<alias>/` paths. Use a codemod script; do
     not edit them by hand.
   - Change the tsconfig to `module`/`moduleResolution: "node16"` and keep `"type": "commonjs"`.
   - Add `experimentalDecorators: true` here, ready for §5.1.
   - Split out `tsconfig.build.json` (excluding tests).
2. **Path aliases at build time.**
   - Drop `module-alias` and the `_moduleAliases` block from `package.json`.
   - Build with `tsc -p tsconfig.build.json && tsc-alias -p tsconfig.build.json`.
   - The output still mirrors `src` file for file, which the `readdir`-based loader requires.
   - The Vitest aliases in `vitest.config.mts` stay as they are.
3. **oxlint** replaces ESLint.
   - `.oxlintrc.json` with: plugins `typescript`, `oxc`, `import`, `node`,
     `vitest`, and `options.typeAware: true` (needs `oxlint-tsgolint`).
   - Carry over today's two rule exceptions: `no-non-null-assertion` off and
     `unified-signatures` off.
   - Delete `eslint.config.mjs` and remove the ESLint packages.
   - Existing violations that oxlint reports are either fixed, if the fix is mechanical, or
     disabled with a TODO in the config. The lint step must pass in CI.
4. **oxfmt** replaces Prettier.
   - `.oxfmtrc.json` with `tabWidth` 4, `printWidth` 80.
   - Reformat the whole repo in **one dedicated commit** and add its hash to
     `.git-blame-ignore-revs`.
5. **Scripts and CI.** Rename the scripts to `lint` and `format`. CI gains a
   lint job next to type-check and test.
6. **Dependency updates.**
   - **Minors and patches:** update in bulk.
   - **Majors:** update one per commit, each verified by type-check, tests, and a manual smoke run
     of the code that uses them.
     - `d3` 6 → 7 (ESM-only; one user, `utils/managers/BeatmapManager.ts`; loaded through Node's
       `require(esm)`)
     - `@types/d3` to match `d3`
     - `@google/genai` 1 → 3 (`ask.ts`, `geminiRequest.ts`)
     - `@rian8337/osu-*` to the latest beta, using the existing script
   - **Drop `dotenv`:** use Node's built-in `process.loadEnvFile()`, called once in
     `main.ts`. Remove the extra `config()` calls in `OfficialDatabasePool.ts` and
     `OfficialDatabaseTables.ts`.
   - **Node 26 everywhere (production runs Node 26):** set `engines.node` to `">=26"`, the CI
     `node-version` to 26 in every job, and `@types/node` to 26. Node 26 provides `Symbol.dispose`,
     `Symbol.asyncDispose`, `DisposableStack`, and `AsyncDisposableStack` natively, so no polyfill is
     needed (§5.11).
   - Leave the `erlpack` git pin as it is.
7. **tsdown: skipped (Claude's call).**
   - Interaction discovery reads folders at runtime, so the output must mirror `src` file for
     file. tsdown would need its unbundle mode for that, which adds little.
   - Bundling would also put a layer in front of four native modules (canvas, opus, erlpack,
     sodium).
   - tsdown's main benefits are already covered: alias rewriting by tsc-alias, and ESM-only
     dependencies by Node's `require(esm)`.
   - Revisit if the project ever moves to ESM or stops discovering files at runtime.

### 5.1 Dependency container (`src/dependencies/`)

Use this structure:

- `container.ts`: `getContainer()` and `useContainer()`.
- `decorator.ts`: `Injectable(token)` stores the token as metadata and registers the class later.
- `register.ts`: `registerDependencies(container)` registers every decorated class.
- `tokens.ts`: `dependencyTokens` (`Symbol.for(...)` typed as `InjectionToken<I...>`).

Rules:

- **Always `@inject(token)` explicitly** on every constructor parameter. Vitest's transformer does
  not emit `design:paramtypes`, and tsyringe merges explicit tokens into an empty paramtypes list,
  so explicit tokens make DI work identically under `tsc` and Vitest. `emitDecoratorMetadata` is
  therefore unnecessary. Enable `experimentalDecorators` only.
- `import "reflect-metadata"` is the first line of `main.ts` and of the Vitest setup file.
- Services are registered as singletons. Handlers are registered as singletons too: they are
  stateless, and per-interaction state lives in local variables.
- Interaction handlers use **multi-registration**: every handler class of a kind is registered
  under that kind's token, and the registry resolves them all with `resolveAll`. See 5.3 for how
  the registry combines this with folder paths.

**Loading decorated classes.** A decorator only runs when its module is imported, so every
injectable class must be imported before it is resolved. There are two cases:

- **Services, repositories, and other non-handler classes** use the barrel pattern from the user's
  other projects:
  - Each folder has an `index.ts` that re-exports its classes.
  - `dependencies/register.ts` imports each barrel for its side effects (`import "../services";`)
    before calling the `Injectable` registration.
  - `tokens.ts` imports interfaces with `import type` only. Otherwise `tokens.ts` → barrel →
    class → `tokens.ts` would form a runtime import cycle.
- **Interaction handlers** use no barrels. The folder-walking loader (§5.4) already `import()`s
  every handler file. It registers each discovered class directly under its kind's multi-token,
  together with the routing key from its path. The class and the path are both known at that
  point, so handlers do not go through the global "classes" metadata list.
- **Completeness test.** The weak spot of barrels is a class someone forgot to export, which fails
  only at runtime with "unregistered dependency token". To catch it in CI:
  - A unit test builds a container with `registerDependencies` and placeholder runtime instances.
  - It asserts `container.isRegistered(token, true)` for every entry in `dependencyTokens`.
  - It uses `isRegistered` rather than `resolve`, so no constructors run against the placeholder
    `Db`s.

**Runtime instances.** Some dependencies only exist after an async step at runtime, such as a
connected database or the constructed client. A class decorator cannot create them. `main.ts`
creates them first, then passes them to registration explicitly:

```ts
registerDependencies(container, {
    config,               // validated IConfigService data
    discordClient,        // the Bot/Client instance
    aliceDb, elainaDb,    // Db handles from MongoConnections (§5.8)
    officialDb,           // the mysql2 pool
});
```

`registerDependencies(container, instances)` calls `container.registerInstance(token, value)` for
each runtime instance, then registers every `@Injectable` class. A test passes its own instances to
the same function (§5.9), so the wiring in tests and production cannot drift apart. `logger` and
`i18n` are ordinary `@Injectable` services.

### 5.2 Configuration (`IConfigService`)

- A zod schema validates `process.env` at startup and fails fast with a clear message. The schema
  replaces the hand-written `ProcessEnv` augmentation in `globals.d.ts`.
- **Required vs optional env vars (decided with the user).** `isDebug` is determined first, from
  `inspector.url()` as today. It selects which mode-specific vars are required:

  | Rule | Vars |
  |---|---|
  | Always required | `DROID_API_KEY`, `OSU_API_KEY`, `ELAINA_DB_KEY`, `ALICE_DB_KEY`, `OFFICIAL_DB_HOSTNAME`, `OFFICIAL_DB_USERNAME`, `OFFICIAL_DB_PASSWORD`, `OFFICIAL_DB_NAME`, `OFFICIAL_DB_PREFIX`, `DROID_SERVER_INTERNAL_KEY`, `DPP_BROKER_URL`, `DPP_BROKER_KEY`, `DPP_SCORE_SERVICE_URL`, `DPP_SCORE_SERVICE_KEY` |
  | Required in production | `BOT_TOKEN`, `BOT_DEPLOY_ID`, `BOT_UNDEPLOY_ID` |
  | Required in debug | `DEBUG_BOT_TOKEN`, `DEBUG_BOT_DEPLOY_ID`, `DEBUG_BOT_UNDEPLOY_ID` |
  | Optional: log a warning at startup; the feature fails when used | `TATSU_API_KEY`, `YOUTUBE_API_KEY`, `DISCORD_OAUTH_BACKEND_INTERNAL_KEY` |

  `DROID_SERVER_INTERNAL_KEY` and the `DPP_*` vars are required because the bot relies on them
  to reach the user's own infrastructure.
- `IConfigService` exposes:
  - typed env access
  - `isDebug`
  - the bot owner list
  - the existing static lists (`verifyPerm`, `ppChannel`, activity and avatar lists)
  - maintenance state (`maintenance`, `maintenanceReason`), readable and writable
- **Bridge:** legacy `Config` becomes a facade over the DI `IConfigService` instance. For example,
  `Config.maintenance` is a static getter and setter backed by the service. Both worlds therefore
  share one maintenance flag. `Config.isDebug` keeps its semantics.

### 5.3 Handler model

Each kind has an interface (`IChatInputInteractionHandler`, `ISubcommandGroupInteractionHandler`, `ISubcommandInteractionHandler`, `IUserContextMenuInteractionHandler`, `IMessageContextMenuInteractionHandler`, `IButtonInteractionHandler`, `IModalSubmitInteractionHandler`, `IAutocompleteInteractionHandler`) and a class decorator of the same name without the `I` prefix. Every `run` takes one `InteractionHandlerContext`, which carries the narrowed `interaction` and the resolved `language`. The decorator records the handler kind and
registers the class under the kind's multi-token.

| Kind | Interface method | Definition source | Bot-specific `meta` |
|---|---|---|---|
| Chat input command | `run(context)`, optional `beforeSubcommand(i): Promise<boolean>` | `SlashCommandBuilder` | category, examples, permissions, cooldown, replyEphemeral, instantDeferInDebug |
| Subcommand group | optional `beforeSubcommand(i): Promise<boolean>` | `SlashCommandSubcommandGroupBuilder` | permissions, cooldown, replyEphemeral, instantDeferInDebug |
| Subcommand | `run(context)` | `SlashCommandSubcommandBuilder` | permissions, cooldown, replyEphemeral, instantDeferInDebug |
| User / message context menu | `run(context)` | `ContextMenuCommandBuilder` | cooldown, replyEphemeral, instantDeferInDebug |
| Button | `run(context)` | none (name from path) | cooldown, replyEphemeral, instantDeferInDebug |
| Modal submit | `run(context)` | none (name from path) | replyEphemeral, instantDeferInDebug |
| Autocomplete | `run(context)` | none (name from path, mirrors command tree) | none |

- Handlers declare `readonly data = new SlashCommandBuilder()...` (or the kind's builder) and
  `readonly meta = {...} satisfies ChatInputMeta` as class properties. Builders cover
  `contexts`, `integrationTypes`, and options. `defaultMemberPermissions` is **not** set in the
  builder: `/deploy` keeps deriving it from `meta.permissions` exactly as today. That avoids two
  sources of truth for permissions.
- **Routing comes from the path.** A handler's place in the tree comes from its file's location:
  `subcommands/`, `subcommandGroups/`, the command folder, and kind folders. The decorator does
  not name a parent. Today's file naming (`<cmd>-<group>-<sub>.ts`) stays.
- **Subcommand dispatch is done by the pipeline, not by the parent.** The pipeline resolves the
  leaf (command, then group, then subcommand) and calls, in order:
  1. the parent's `beforeSubcommand`, if defined, which returns `false` to stop
  2. the group's `beforeSubcommand`, if defined
  3. the subcommand's `run`

  `meta` checks (permissions, ephemeral, instant defer) combine across the chain the same way
  today's `runCommand` and `CommandHelper.runSlashSubOrGroup` combine them. This replaces explicit
  `CommandHelper.runSlashSubcommandOrGroup` delegation **for migrated commands only**.
- **Builder assembly:** at load time, the registry attaches each subcommand and group builder to
  its parent's builder, following the folder tree. The result produces the
  `ApplicationCommandData` that `/deploy` sends to Discord.
- **Validation, both at startup and in a unit test over the real tree:**
  - a builder's name must equal the name derived from its path
  - every subcommand must have a parent
  - no name may be registered by both a legacy handler and a new one

  Any failure aborts startup.
- **Subcommands reached from a select menu**, via `runSlashSubcommandNotFromInteraction`: in the new
  model, the shared logic goes into a service that both the subcommand handler and the select-menu
  path call. Phase 1 needs no general mechanism for this unless a reference handler uses it.
  Avoid choosing one that does.

### 5.4 Loading & the transitional registry

- `InteractionLoader` keeps the existing `readdir` walk over the same folders. For each file it
  `import()`s the module, then:
  - **If** the module exports a class with handler-kind metadata, the class is a new-model handler:
    its path determines its routing key, and it is resolved from the container.
  - **Otherwise** it is a legacy module and is loaded exactly as today.
- **A command tree migrates as a whole (Claude's call).** A tree is the parent, its groups, its
  subcommands, and its matching autocomplete tree. A legacy parent never delegates to a migrated
  subcommand, and the reverse never happens either. Startup validation rejects a tree that mixes
  legacy and new handlers. This avoids adapters in both directions and avoids mixed builder
  assembly. Buttons, modals, and context menus are single files, so they migrate individually.
- `IInteractionRegistry` is the single read model over both. It offers lookup by kind and name,
  iteration (for `/help`), and "get deploy data" (for `/deploy`), using legacy `config` or new
  `data`/`meta` behind one descriptor shape: name, category, description, examples,
  `toApplicationCommandData()`.
- **Bridge:** `client.interactions` stays populated for legacy consumers. `/deploy`, `/help`,
  `AutocompleteHelper`, and `CommandHelper` move to `IInteractionRegistry` in phase 1, because they
  must see migrated handlers. `settings-command-*` and `match-start` may stay on
  `client.interactions` if legacy entries remain sufficient for their use (to be confirmed during
  planning).
- The loading logic moves out of `Bot.ts`. `Bot` keeps only construction and login, and the
  bootstrap order lives in a separate `Bootstrap`/`main.ts` sequence.

### 5.5 Interaction pipeline

- `InteractionDispatcher` is the single entry point for `interactionCreate`. It resolves the target
  through `IInteractionRegistry`, then runs an ordered list of small injectable **steps**. Each
  step reads a shared `InteractionPipelineContext` (interaction, resolved handler chain, merged `meta`,
  locale, owner-execution flag) and may stop the chain with a reply.
- Steps, in order. Each kind uses the subset that applies today:
  1. debug-mode gate
  2. handler-not-found reply
  3. maintenance gate
  4. top-level permission check (the command's own `meta.permissions`)
  5. cooldown (global, guild, channel)
  6. usage log
  7. ephemeral decision (includes the "command disabled" rule, see below)
  8. instant defer in debug
  9. run, with error reply and `client.emit("error")`. For slash commands, "run" walks the chain:
     parent `beforeSubcommand`, then the group's permission check, then the group's
     `beforeSubcommand`, then the subcommand's permission check, then the subcommand's `run`.
- **Order is preserved exactly, including for migrated commands (Claude's call).** Today, permissions
  for subcommands and groups are checked inside `CommandHelper.runSlashSubOrGroup`. That happens
  after the cooldown is set, after the usage log, after the instant defer in debug, and after the
  parent's own pre-logic. A rejection there forces `ephemeral = true`. The new pipeline reproduces
  this order, so migrating a command never changes its behaviour: a subcommand permission failure
  still uses up the cooldown, as it does today.
- **"Disabled" commands are not blocked (verified current behaviour).** A command is disabled when
  `CommandUtilManager` sets its cooldown to `-1`, globally, per guild or per channel.
  `CommandHelper.isCommandEnabled` is only read in the ephemeral decision. A disabled command still
  runs, but its reply is forced to be ephemeral. The `-1` is also clamped away by `Math.max(…, 0)`
  in the cooldown calculation. The pipeline keeps exactly this behaviour. Turning it into a real
  gate would be a separate, deliberate change outside phase 1.
- **Legacy handlers run through the same pipeline.** The behaviour of the five `runX.ts` utilities
  is ported into steps, and the utilities are deleted. Their `config` toggle entries are kept, or
  the toggle system is told they no longer exist; decide during planning. Each step is unit-tested
  against today's behaviour: each `runX.ts` branch becomes a test case **before** porting. This is
  the riskiest part of phase 1.
- `interaction.ephemeral` (the augmentation) remains the mechanism the responder reads, so
  legacy `InteractionHelper` and the new responder agree.

### 5.6 Discord-facing services

- **`IInteractionResponder`** is the injectable equivalent of `InteractionHelper`: `deferReply`,
  `deferUpdate`, `reply`, `update`, with the same semantics, including ephemeral handling and
  replied/deferred detection. `InteractionHelper`'s static methods delegate to the DI instance, so
  both share one implementation.
- **`IPromptService`** wraps `MessageButtonCreator` / `SelectMenuCreator` collector flows behind
  promise-returning methods. Example: `confirm(interaction, options): Promise<boolean>`. Phase 1
  covers only the prompts that the reference handlers use, plus `confirm` if none of them do.
  Pagination is added when the first migrated handler needs it.
- **`IDiscordGateway`** covers client lookups handlers need (fetch channel, guild, user), error
  reporting, and bot identity. Handlers never receive `Client` directly. Phase 1 adds only methods
  that the reference handlers use.
- **`ILocaleService`** is the injectable `CommandHelper.getLocale`. Legacy delegates to it.

### 5.7 Internationalization

- i18next is initialized at bootstrap with namespaces per handler. Resources live in JSON files
  under `src/locales/<lang>/<namespace>.json` and are copied to `dist` at build time.
- Language codes: the existing `en | kr | id | es` remain the internal `Language` type, so the DB
  values and legacy code are unchanged. Mapping to Discord's locale codes (`ko`) is the locale
  service's concern.
- `II18nService` wraps i18next:
  - `t(language, "ns:key", vars)`
  - fallback to `en`, matching today
  - `createTranslator(ns, language)` returns a bound translator
- Typed keys come from i18next's TypeScript resource augmentation, so a missing key is a type error.
- Reference handlers move their strings from `Localization` classes to JSON (all four languages)
  and delete their old localization class. Every other handler keeps its `Localization` class.

### 5.8 Data access: repositories over Mongo and SQL

All new code reaches MongoDB and the official SQL database only through **repositories behind
interfaces**. Handlers and services never see a `Db`, `Collection`, or pool. This mirrors the
pattern already used for Mongo in another of the user's projects, which reads the same
`AliceDB`/`ElainaDB`.

- **Connections.**
  - A `MongoConnections` class (`AsyncDisposable`) connects to both clusters. If the second
    connection fails, it closes the first before rethrowing, and disposing it closes both clients.
  - It exposes `aliceDb` and `elainaDb`, which are registered as runtime instances (§5.1).
  - The current connection URIs and the `ignoreUndefined: true` client option move into it from
    `DatabaseManager`.
- **Repositories.**
  - One repository per collection, e.g. `IUserBindRepository` / `UserBindRepository`. It is
    `@Injectable`, injects `@inject(tokens.elainaDb) db: Db`, and takes the collection in its
    constructor.
  - Methods express intent, e.g. `findDiscordIdByUid(uid)` or `getPing()`, rather than exposing
    generic `find`/`update` passthroughs.
  - **Repositories return plain documents, not active records.** In today's code, 41 of the 45
    `database/utils/*` classes (`UserBind`, `PlayerInfo`, …) call `DatabaseManager` themselves:
    they are active records whose methods write to the database. A migrated handler gets the plain
    `Database*` document types from `structures/database/` from a repository, and calls a service
    for behaviour such as binding, coins, or clans. Turning active-record methods into services
    happens per collection as handlers migrate.
  - Validating reads with zod is optional per repository. Use it where the collection is also
    written by other systems.
- **SQL.**
  - The official database follows the same shape: an `I…Repository` over the injected mysql2
    pool and table prefix from config.
  - Phase 1 creates only the SQL repositories the reference handlers need. Possibly none.
- **Scope in phase 1.**
  - The connection class, the tokens, and the repositories the reference handlers need. For
    `ping`, that is a small `IDatabaseHealthRepository` that pings each database.
  - The legacy `*CollectionManager` classes are not converted in phase 1.
- **Bridge.**
  - `DatabaseManager.elainaDb` / `aliceDb` become a facade over the **same** `Db` instances from
    `MongoConnections`, with collection managers built over them. There is exactly one connection
    per database.
  - `Manager.client` stays populated, via the bridge, for legacy statics.

### 5.9 Test infrastructure (`tests/`)

- **Tests live in a top-level `tests/` folder, not in `src/`.** The layout:

  ```
  tests/
    setup/        setup.ts (reflect-metadata), createTestContainer
    mocks/        fake services: responder, prompt, gateway, config, i18n, locale, logger
    fakes/        typed discord.js fakes: createFakeChatInput, createFakeButton, …
    unit/         mirrors src/ paths, e.g. unit/utils/helpers/StringHelper.test.ts
    integration/  e.g. the real interaction-tree loading and validation test
  ```

- **Move the 7 existing `src/**/*.test.ts` files** to `tests/unit/<same path>`. Change their
  relative imports (`./StringHelper`) to the `@<alias>/` paths. This happens in the tooling step
  (§5.0), as a pure move with no edits to the test logic.
- **Config:**
  - Add the alias `@test/*` → `tests/*` in `tsconfig.json` paths and `vitest.config.mts`.
  - `tsconfig.json` includes `src` and `tests`, so type-check and oxlint cover tests.
  - `tsconfig.build.json` sets `rootDir: src` and excludes `tests`.
  - Vitest's `include` becomes `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`,
    with `setupFiles: ["./tests/setup/setup.ts"]` and `mockReset: true`.
  - Remove the `**/*.test.ts` exclude from the tsconfig; it is no longer needed.
- Vitest setup file: `import "reflect-metadata"`.
- `createTestContainer({ overrides? })` returns a child container. It is built with the **same**
  `registerDependencies(container, instances)` used in production:
  - Config is a test config.
  - The Discord-facing services (responder, prompt, gateway, locale) are fakes.
  - i18n uses the real JSON resources.
  - `aliceDb`, `elainaDb`, and `officialDb` are deliberately empty placeholder objects
    (`{} as Db`). Any unit test that accidentally reaches a database fails loudly. Tests that need
    data override the repository with a fake.
  - It is `AsyncDisposable`.
- **Repository integration tests use a real, throwaway MongoDB** via `mongodb-memory-server`:
  - A `startTestMongo()` helper starts a server and is `AsyncDisposable`. Each test file gets its
    own server, so the fixed database names `AliceDB` and `ElainaDB` are safe to use.
  - Tests drop the databases in `beforeEach`, and construct repositories directly over the real
    `Db`.
  - CI caches the `mongod` binary in `~/.cache/mongodb-binaries`, keyed on the lockfile.
  - `mongodb-memory-server`'s install script is not allowed to run (`pnpm-workspace.yaml`), so
    the binary downloads on first use instead.
- SQL repository integration tests, which use a throwaway MariaDB process, are added when the first
  SQL repository is migrated, not in phase 1.
- Typed discord.js fakes, e.g.:
  - `createFakeChatInput({ commandName, subcommand?, group?, options, user?, member?, guildId?, channelId?, locale? })`
  - `createFakeButton({ customId, ... })`
  - `createFakeModal({ customId, fields })`
  - `createFakeUserContextMenu`, `createFakeMessageContextMenu`, `createFakeAutocomplete({ focused, options })`

  Each implements only what handlers read: `options.get*`, `user`, `member`, `guildId`,
  `channelId`, `customId`, `fields.getTextInputValue`, `inGuild()`, `isX()` guards, `ephemeral`.
  The rest is absent, so unexpected access fails loudly rather than returning `undefined`. Fakes are
  typed as the real discord.js interface via a single, contained cast.
- Fake users and members are plain objects, built with `createFakeUser`, `createFakeMember`.
- Required test layers:
  - unit tests per pipeline step
  - unit tests per reference handler, resolved from the test container
  - integration tests per new Mongo repository, against `mongodb-memory-server`
  - a registry test that loads the real `interactions/` tree and validates names and structure
  - a test asserting that each reference command's assembled builder JSON matches what is
    currently deployed (the legacy `config.options` → `toJSON()` equivalence)

### 5.10 Bootstrap order (`main.ts`)

1. `reflect-metadata`, then env validation through the zod config.
2. Set the osu! API keys: `DroidAPIRequestBuilder` and `OsuAPIRequestBuilder`.
3. Create the runtime instances: `MongoConnections.connect(...)`, the official mysql2 pool, and the
   `Bot` (not logged in yet).
4. `registerDependencies(container, instances)`.
5. i18next init, legacy `LocaleHelper.loadLocales()`, `AnniversaryTriviaManager.init()`.
6. Load interactions (new and legacy) and validate the tree, aborting on error. Load events.
7. Login.
8. `initUtils` (unchanged), then deploy/undeploy auto-registration through the registry.

### 5.11 Resource lifetimes: `Disposable` / `AsyncDisposable` (convention for this and later phases)

Anything that owns a resource implements `[Symbol.dispose]` (synchronous cleanup) or
`[Symbol.asyncDispose]` (cleanup that awaits). Resources include connections, pools, the Discord
client, timers and intervals, collectors, schedulers, caches with timers, and temporary files.
Callers use `using` / `await using`, or put the resource in a `DisposableStack` /
`AsyncDisposableStack`.

- **Production shutdown.**
  - `main.ts` collects every runtime instance into one `AsyncDisposableStack` as it is created
    (§5.10): `MongoConnections`, the mysql2 pool, the `Bot` (whose dispose calls `destroy()`), and
    the scheduler services.
  - A shutdown handler for `SIGINT`/`SIGTERM` disposes the stack, in reverse creation order, with
    a timeout after which it force-exits.
  - Today the bot has no graceful shutdown at all; this adds one.
- **DI singletons.** tsyringe disposes nothing itself.
  - Singletons that own resources implement the dispose symbol.
  - The bootstrap adds them to the stack once resolved.
  - Owning a timer counts as owning a resource. Examples: `CommandHelper` cooldowns, the
    `setTimeout` cooldown sets in event utilities, `LoungeLockManager`-style refreshers.
- **Timers move into an injectable scheduler or clock service.**
  - Phase 1 introduces it, but only migrates the timers the reference handlers and pipeline steps
    use: the pipeline's cooldown store.
  - Disposing it clears every pending timer.
  - Tests use Vitest fake timers against it.
- **Tests.**
  - `await using container = await createTestContainer()`, `await using mongo = await
    startTestMongo()`. Cleanup happens even when an assertion throws, with no `afterEach`
    bookkeeping.
  - Per-test resources use `using` inside the test body. Per-file resources, such as one
    `mongod` per file, stay in `beforeAll`/`afterAll`, because their lifetime spans many tests.
- **Prompt service collectors** (§5.6): discord.js's `end` event stays the mechanism for cleaning
  up after a collector finishes. It already covers timeouts and normal completion.
  - Disposal only adds **early exit**: disposing calls `collector.stop()`, which fires `end` as
    usual.
  - A handler that throws or returns mid-prompt therefore ends the collector immediately, instead
    of leaving it running until its timeout.
  - The prompt service also tracks its open collectors and stops them all when it is disposed at
    shutdown.
- **TypeScript.**
  - `lib` gains `"esnext.disposable"`.
  - `target` stays `es2022`, so TS lowers `using` and `await using` itself.
  - The `Symbol.dispose`/`Symbol.asyncDispose` symbols and the `DisposableStack` globals must exist
    at runtime; Node 26 provides them natively (§5.0).

## 6. Decisions and who made them

| Decision | By |
|---|---|
| Hybrid approach (C): separate the Discord layer from business logic | User |
| tsyringe, following the `dependencies/` pattern from another project | User |
| All interaction kinds, not just slash commands | User |
| Definitions via discord.js builders, no hand-typed config | User |
| Folder layout stays the router (Next.js-like) | User, with proposal |
| i18next adopted | User |
| Phase 1 scope: foundations + one reference handler per kind | User |
| Explicit `@inject` everywhere, no `emitDecoratorMetadata` | Claude |
| zod for env config | Claude |
| Tooling upgrade in phase 1: oxfmt, oxlint, updated libraries | User |
| Tests live in top-level `tests/`, not `src/` | User |
| `tests/` layout (setup/mocks/fakes/unit/integration); `@test` alias | Claude |
| TypeScript 7 + tsc-alias, dropping `module-alias` and `dotenv`; tooling as separate leading commits | Claude |
| tsdown skipped (runtime folder discovery; native modules) | Claude |
| All Mongo (and SQL) access through repositories behind interfaces | User |
| `mongodb-memory-server` for repository integration tests | User |
| Barrel side-effect imports for services/repositories; loader registers handlers directly; `isRegistered` completeness test over all tokens | Claude |
| `Disposable`/`AsyncDisposable` for every resource owner, in this and later phases | User |
| Node 26 for production, CI, `engines`, and `@types/node` (no disposable polyfill) | User |
| Graceful shutdown via one `AsyncDisposableStack`; timers behind a disposable scheduler service | Claude |
| Runtime instances passed explicitly to `registerDependencies(container, instances)`, shared by tests | Claude |
| Repositories return plain documents; active-record utils are converted into services per collection later | Claude |
| Repositories with intent-named methods, not generic passthroughs | Claude |
| Unit-test containers use empty placeholder `Db`s so accidental DB access fails loudly | Claude |
| Required/optional env var split (§5.2), incl. `DROID_SERVER_INTERNAL_KEY` and `DPP_*` required | User |
| Bot-specific settings in a typed `meta` alongside the builder | Claude |
| Pipeline-driven subcommand dispatch, with an optional `beforeSubcommand` hook | Claude |
| Legacy handlers go through the new pipeline (the `runX.ts` utilities are deleted) | Claude |
| Static facades (`Config`, `DatabaseManager`, `InteractionHelper`, `Manager.client`, `getLocale`) backed by DI instances | Claude |
| `defaultMemberPermissions` derived from `meta.permissions` by `/deploy`, not set in builders | Claude |
| Internal `Language` codes unchanged; locale-to-Discord mapping in the locale service | Claude |
| Startup aborts on a tree or name validation failure | Claude |
| Command trees (with their autocomplete trees) migrate whole; mixed trees are rejected | Claude |
| Pipeline preserves today's gate order exactly, including subcommand permission timing | Claude |
| "Disabled" commands stay non-blocking (ephemeral only), matching current behaviour | Claude |

## 7. Left to the builder

- Exact names and file locations of new interfaces, services, and test helpers, within the
  conventions above.
- Which concrete handlers serve as references, provided the set covers each kind, a command with
  subcommands, and preferably a subcommand group. Avoid handlers that use
  `runSlashSubcommandNotFromInteraction` or heavy collector flows.
- Whether the legacy `client.interactions` collections are kept up to date with migrated entries,
  or whether consumers that need migrated handlers are all moved to the registry. The constraint is
  that every consumer sees every handler.
- How the build copies `src/locales/**` to `dist`.
- How `InteractionPipelineContext` passes merged `meta` between steps.
