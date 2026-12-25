# Ticket Command (ticket domain, step 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate `/ticket`, its 11 subcommands and its autocomplete to the DI handler model, reading tickets and presets through real repositories.

**Architecture:** Two new repositories return whole plain documents, and handlers read through them. Ticket actions still go through `LegacySupportTicketService`. A presenter and a preset service get temporary `Legacy*` adapters over the old classes, which steps 2 and 3 replace.

**Tech Stack:** TypeScript, tsyringe, discord.js 14, MongoDB, i18next, Vitest, `mongodb-memory-server`.

**Spec:** `docs/superpowers/specs/2026-12-12-ticket-domain-design.md` (Step 1 only)

## Global Constraints

- **Never `git commit`** or touch the git index. Each task ends with a hand-over and a suggested commit message; the user commits.
- Work on branch `refactor/di-ticket-command`, created from `master`.
- Patterns to copy: `src/repositories/BoosterRoleRepository.ts` (repository), `src/interactions/commands/Tools/booster/subcommands/booster-remove.ts` (subcommand), `src/interactions/buttons/Support Ticket/closeSupportTicket.ts` (ticket handler and permission check), `tests/unit/interactions/buttons/Support Ticket/closeSupportTicket.test.ts` (handler test).
- Every constructor parameter has an explicit `@inject(token)`. Public methods are on interfaces. Function and method names are verb phrases.
- JSDoc is for consumers only; maintainer notes go in `//` comments.
- Test files contain no casts; casts live only in `tests/fakes/`.
- See each new test fail before implementing.
- New classes are exported from their folder's `index.ts`, which is what registers them.
- Permission rejections use `interactionPipeline:noPermissionToExecuteCommand`.
- Meta, check order, option definitions and reply texts match the legacy handler, apart from the fixes in the spec.
- Verification for every task: `pnpm type-check`, `pnpm lint` and `pnpm test` all pass (baseline: 932 tests), then `pnpm format`. Type-check and lint can run at the same time.

## Changed during implementation (2026-12-25)

The user wants no plain helper functions that a test can only replace with `vi.mock`, so Tasks 3
and 4 were built differently. Where the tasks below disagree, this section wins.

- `findCommandTicket` became `ISupportTicketService.resolveTicket({ channelId, authorId?, ticketId? })`.
  It takes no interaction; each handler passes its options.
- `buildTicketModal` became `ISupportTicketPresenter.buildModal(options)`.
- The page rendering of `list` and `assigned` became `ISupportTicketPresenter.buildListPages(options)`,
  which returns one embed per page. `getStatusLabel` and `getThreadChannelURL` left the interface.
- `Nullish<T>` in `src/structures/utils/` is `T | null | undefined`. Ticket lookups and filters accept
  it, so handlers pass on options as discord.js returns them.
- `showPages` gives the legacy creator copies of the embeds, because it empties their fields.

## Review Focus

- Two assigned tickets with the same number from different authors: both are listed (Tasks 1 and 4).
- Only one of `author` and `id` is given: the channel's ticket is used (Task 3).
- More than five tickets: page 2 starts numbering at 6 (Task 4).
- Autocomplete text that is not a valid pattern, such as `(`: an empty list, nothing throws (Task 2).
- The user declines the move confirmation: nothing is moved and nothing else is sent (Task 4).

---

### Task 1: Ticket repository, and the migrated handlers read through it

**Files:**
- Create: `src/repositories/ISupportTicketRepository.ts`, `src/repositories/SupportTicketRepository.ts`
- Modify: `src/repositories/index.ts`, `src/dependencies/tokens.ts`
- Modify: `assignSupportTicket.ts`, `unassignSupportTicket.ts`, `closeSupportTicket.ts`, `reopenSupportTicket.ts`, `moveSupportTicket.ts`, `editSupportTicket.ts` in `src/interactions/buttons/Support Ticket/`, and `src/interactions/modals/Support Ticket/ticket-edit.ts`
- Modify: `src/services/tickets/ISupportTicketService.ts`, `src/services/tickets/LegacySupportTicketService.ts`
- Create: `tests/fakes/fakeSupportTicketRepository.ts` (export from `tests/fakes/index.ts`)
- Modify: `tests/fakes/fakeSupportTicketService.ts`, `tests/unit/interactions/buttons/Support Ticket/createSupportTicketTestContainer.ts`, and the tests of the seven handlers
- Test: `tests/integration/repositories/SupportTicketRepository.int.test.ts`
- Delete: `tests/integration/services/LegacySupportTicketService.int.test.ts` (it only tests `findByThreadChannel`)

**Interfaces:**
- Produces, token `dependencyTokens.supportTicketRepository`:

```ts
interface ISupportTicketRepository {
    findByThreadChannel(threadChannelId: Snowflake): Promise<DatabaseSupportTicket | null>;
    findByAuthor(authorId: Snowflake, ticketId: number): Promise<DatabaseSupportTicket | null>;
    // Both lists are sorted by `createdAt`, newest first.
    listByAuthor(authorId: Snowflake, status?: SupportTicketStatus): Promise<DatabaseSupportTicket[]>;
    listByAssignee(assigneeId: Snowflake, filter?: TicketFilter): Promise<DatabaseSupportTicket[]>;
}
interface TicketFilter { readonly authorId?: Snowflake; readonly status?: SupportTicketStatus }
```

- Produces, in tests: `createFakeSupportTicketRepository(): Mocked<ISupportTicketRepository>`. Finds resolve `createFakeSupportTicket()`; lists resolve `[createFakeSupportTicket()]`. `createSupportTicketTestContainer()` also returns it as `repository`.
- Removes: `ISupportTicketService.findByThreadChannel`.

- [ ] **Step 1:** `git switch -c refactor/di-ticket-command`
- [ ] **Step 2: Write the repository integration tests.** Insert documents with `databases.instances.aliceDb.collection("supportticket").insertMany(...)`, built with `createFakeSupportTicket`.

```ts
it("finds a whole ticket by its thread channel")
    // toMatchObject(createFakeSupportTicket()); "other" -> null
it("finds a ticket by author and number")
    // tickets { authorId: "a", id: 1, title: "A1" } and { authorId: "b", id: 1, title: "B1" }
    // findByAuthor("b", 1) -> title "B1"; findByAuthor("a", 2) -> null
it("lists an author's tickets, newest first")
    // ids 1, 2, 3 with createdAt new Date(1), new Date(3), new Date(2) -> ids [2, 3, 1]
it("filters an author's tickets by status, including open")
    // SupportTicketStatus.open may be 0, so this catches a truthiness check
it("lists same-numbered tickets of different authors for an assignee")
    // both have id 1 and assigneeIds ["staff"] -> length 2; a ticket assigned to "other" is left out
it("filters an assignee's tickets by author and status")
it("ignores filters that are undefined")
    // listByAssignee("staff", { authorId: undefined, status: undefined }) -> every assigned ticket
```

- [ ] **Step 3:** Run `pnpm vitest run SupportTicketRepository`. Expected: FAIL, the token does not exist.
- [ ] **Step 4: Implement the repository** over the `supportticket` collection, with no projections. Run Step 3 again. Expected: PASS.
- [ ] **Step 5: Repoint the handler tests.** In the seven test files, replace `service.findByThreadChannel` with `repository.findByThreadChannel`. Run `pnpm vitest run "Support Ticket"`. Expected: FAIL, the handlers still call the service.
- [ ] **Step 6: Repoint the seven handlers.** Inject `supportTicketRepository` as the first constructor parameter and look tickets up through it. Remove `findByThreadChannel` from the service interface, the adapter, the fake and the old integration test. Run Step 5 again. Expected: PASS.
- [ ] **Step 7:** Run the full verification, then hand over. Suggested message: `Read support tickets through a repository`

---

### Task 2: Preset repository and preset service

**Files:**
- Create: `src/repositories/ISupportTicketPresetRepository.ts`, `src/repositories/SupportTicketPresetRepository.ts`
- Create: `src/services/tickets/ISupportTicketPresetService.ts`, `src/services/tickets/LegacySupportTicketPresetService.ts`
- Modify: `src/repositories/index.ts`, `src/services/index.ts`, `src/dependencies/tokens.ts`
- Create: `tests/fakes/fakeSupportTicketPreset.ts`, `tests/fakes/fakeSupportTicketPresetRepository.ts`, `tests/fakes/fakeSupportTicketPresetService.ts` (export from `tests/fakes/index.ts`)
- Test: `tests/integration/repositories/SupportTicketPresetRepository.int.test.ts`, `tests/unit/services/tickets/LegacySupportTicketPresetService.test.ts`

**Interfaces:**
- Produces, token `dependencyTokens.supportTicketPresetRepository`:

```ts
interface ISupportTicketPresetRepository {
    findById(id: number): Promise<DatabaseSupportTicketPreset | null>;
    findByName(name: string): Promise<DatabaseSupportTicketPreset | null>;
    listPresets(): Promise<DatabaseSupportTicketPreset[]>;
    searchNames(pattern: string): Promise<string[]>; // case-insensitive regular expression, at most 25
}
```

- Produces, token `dependencyTokens.supportTicketPresetService`:

```ts
interface ISupportTicketPresetService {
    startPreset(interaction: ModalRepliableInteraction, preset: DatabaseSupportTicketPreset): Promise<void>;
}
```

- Produces, in tests: `createFakeSupportTicketPreset(overrides?)` with defaults `{ id: 1, name: "Account Rebind", title: "Rebind" }`; `createFakeSupportTicketPresetRepository()`, whose finds resolve that preset, whose list resolves `[preset]` and whose search resolves `["Account Rebind"]`; `createFakeSupportTicketPresetService()`, which resolves `undefined`.

- [ ] **Step 1: Write the tests.**

```ts
// Integration, documents in `supportticketpreset`
it("finds a whole preset by ID and by name")        // includes id, name and title; null when missing
it("lists every preset")
it("searches names regardless of case")             // "rebind" -> ["Account Rebind"]
it("treats the text as a regular expression")       // "^Acc.*d$" -> ["Account Rebind"]
it("returns at most 25 names")                      // 30 presets -> length 25
it("returns nothing for an invalid pattern")        // "(" -> []

// Unit
it("starts the preset through its legacy processor")
    // vi.spyOn(AccountRebindTicketPresetProcessor.prototype, "process").mockResolvedValue(undefined)
    // process called exactly once with (interaction, preset)
it("rejects for a preset without a processor")
    // preset id 99 -> rejects with "Unable to determine a processor for this ticket preset."
```

- [ ] **Step 2:** Run `pnpm vitest run SupportTicketPreset`. Expected: FAIL.
- [ ] **Step 3: Implement both classes.** `startPreset` is `async`, so that an unknown ID rejects rather than throws. It calls `SupportTicketPreset.createProcessor(preset.id).process(interaction, preset)`. Mark it as a transitional adapter in a `//` comment.
- [ ] **Step 4:** Run Step 2 again. Expected: PASS.
- [ ] **Step 5:** Run the full verification, then hand over. Suggested message: `Add a support ticket preset repository and service`

---

### Task 3: Presenter, paging, ticket lookup and ticket modal

**Files:**
- Create: `src/discord/tickets/ISupportTicketPresenter.ts`, `src/discord/tickets/LegacySupportTicketPresenter.ts`
- Modify: `src/services/tickets/ISupportTicketService.ts`, `src/services/tickets/LegacySupportTicketService.ts`
- Modify: `src/discord/IPromptService.ts`, `src/discord/LegacyPromptService.ts`, `src/discord/index.ts`, `src/dependencies/tokens.ts`
- Modify: `src/interactions/buttons/Support Ticket/createSupportTicket.ts`, `editSupportTicket.ts` (use `buildTicketModal`)
- Create: `tests/fakes/fakeSupportTicketPresenter.ts` (export from `tests/fakes/index.ts`)
- Modify: `tests/fakes/fakePromptService.ts`
- Test: `tests/unit/discord/tickets/LegacySupportTicketPresenter.test.ts`, `tests/unit/services/tickets/LegacySupportTicketService.test.ts`, `tests/unit/discord/LegacyPromptService.test.ts`

**Interfaces:**
- Consumes: `ISupportTicketRepository` (Task 1).
- Produces, token `dependencyTokens.supportTicketPresenter`:

```ts
interface ISupportTicketPresenter {
    buildUserEmbed(ticket: DatabaseSupportTicket, language: Language): EmbedBuilder;
    getStatusLabel(ticket: DatabaseSupportTicket, language: Language): string;
    getThreadChannelURL(ticket: DatabaseSupportTicket): string;
}
```

- Produces, on `IPromptService`:

```ts
// Replies with page 1 and, if there is more than one page, buttons to switch pages.
showPages(
    interaction: RepliableInteraction,
    allowedUserIds: Snowflake[],
    pageCount: number,
    durationSeconds: number,
    renderPage: (page: number) => Pick<InteractionReplyOptions, "content" | "embeds">, // page starts at 1
): Promise<void>;
```

- Produces, as plain functions:

```ts
findCommandTicket(repository: ISupportTicketRepository, interaction: ChatInputCommandInteraction): Promise<DatabaseSupportTicket | null>
buildTicketModal(options: TicketModalOptions): ModalBuilder
interface TicketModalOptions {
    readonly customId: string;
    readonly modalTitle: string;
    readonly titleLabel: string;
    readonly titlePlaceholder: string;
    readonly descriptionLabel: string;
    readonly descriptionPlaceholder: string;
    readonly ticket?: Pick<DatabaseSupportTicket, "title" | "description">; // prefills the inputs
}
```

- Produces, in tests: `createFakeSupportTicketPresenter()` returns a new `EmbedBuilder().setTitle(ticket.title)`, `"Open"`, and `` `https://discord.test/${ticket.threadChannelId}` ``. The fake `showPages` resolves `undefined`.

- [ ] **Step 1: Write the tests.**

```ts
// LegacySupportTicketPresenter
it("builds the user embed of the ticket")      // data.title "Broken"; a field with value "It does not work"
it("labels open and closed tickets")           // "Open", "Closed"
it("links to the thread in the main server")   // channelLink("thread", Constants.mainServer)

// findCommandTicket
it("finds by author and number when both are given")   // findByAuthor("a", 3); findByThreadChannel not called
it("finds by the current channel when neither is given")
it("finds by the current channel when only the author is given")
it("finds by the current channel when only the number is given")

// buildTicketModal
it("builds a title and a description input")
    // custom IDs "title" (Short, max 100) and "description" (Paragraph, max 1500), both required, no value
it("prefills the inputs from a ticket")

// LegacyPromptService.showPages
it("renders the first page, and other pages on request")
    // Spy on MessageButtonCreator.createLimitedButtonBasedPaging. Expect (interaction, {}, ["u1"], 1, 3, 120, <function>).
    // Take the 7th argument of the call and call it with ({ components }, 2):
    // `embeds` becomes what renderPage(2) returned, and `components` is kept.
```

- [ ] **Step 2:** Run `pnpm vitest run tests/unit/discord`. Expected: FAIL.
- [ ] **Step 3: Implement.** The presenter delegates to `toUserEmbed`, `statusToString` and `threadChannelURL` of `new SupportTicket(ticket)`. `showPages` starts from an empty options object, and its page callback does `Object.assign(options, renderPage(page))`; the creator keeps its button row in that same object, so `components` must not be overwritten.
- [ ] **Step 4:** Run Step 2 again. Expected: PASS.
- [ ] **Step 5: Use `buildTicketModal` in the create and edit buttons.** Their existing tests must pass unchanged: `pnpm vitest run "Support Ticket"`.
- [ ] **Step 6:** Run the full verification, then hand over. Suggested message: `Add the building blocks for the ticket command`

---

### Task 4: The `/ticket` command tree

The router rejects a tree that is part legacy and part class-based, so everything here lands together. Work through the groups in order; only Step 8 makes the real-tree test pass.

**Files:**
- Modify: `src/interactions/commands/General/ticket/ticket.ts`, all 11 files in its `subcommands/`, and `src/interactions/autocomplete/General/ticket/ticket.ts`
- Create: `src/locales/en/ticket.json`; modify `src/locales/resources.ts`
- Modify: `.oxlintrc.json` (add `src/interactions/commands/General/ticket/**` and `src/interactions/autocomplete/General/ticket/**` to the migrated-code override)
- Create: `tests/unit/interactions/commands/General/ticket/createTicketTestContainer.ts`, and one test file there per handler
- Modify: `tests/integration/core/interactions/realTree.int.test.ts`
- Delete: `src/localization/interactions/commands/General/ticket/`, `src/localization/interactions/modals/General/ticket-edit/`, `src/localization/interactions/modals/General/ticket-create/` (grep each class name first)

**Interfaces:**
- Consumes: everything that Tasks 1 to 3 produce.
- Produces: `TicketCommand`, `TicketAutocomplete`, and `Ticket{Assign,Assigned,Close,Create,Edit,List,Move,Presets,Reopen,Unassign,View}Subcommand`.
- Produces, in tests: `createTicketTestContainer()`, which extends `createSupportTicketTestContainer()` with the fakes `presenter`, `presetRepository` and `presetService`.

- [ ] **Step 1: Create the strings.** Copy every key of `TicketENTranslation.ts` verbatim into `ticket.json`, and add `"ticketIsOpen": "I'm sorry, the ticket is already open!"`. Register the `ticket` namespace under `en`.

- [ ] **Step 2: Write the real-tree tests.**

```ts
it("assembled ticket JSON matches the legacy options")
    // Like the booster test: convert the options of the legacy `config` in ticket.ts to API JSON by hand.
    // Include choices, min_value, channel_types and autocomplete.
    // contexts: [Guild]; integration_types: [GuildInstall, UserInstall]; default_member_permissions: null
it("merges the cooldown of a ticket subcommand and the ephemeral reply of the command")
    // subcommand "create" -> cooldownSeconds 30, replyEphemeral true, instantDeferInDebug false
it("routes the ticket preset autocomplete to its class-based handler")
    // resolveAutocomplete is defined, and interactions.autocomplete.has("ticket") is false
```

- [ ] **Step 3: Assign, unassign, close, reopen.** Write the tests, see them fail, then implement.

Shared by all four: a missing ticket replies `formatReject("I'm sorry, I could not find the ticket!")` and runs no action; a failure replies with the legacy `...Failed` text and the reason; a success replies with the legacy `...Success` text.

```ts
// assign and unassign: meta { cooldown: 5 }
it("rejects a user who is not staff, before deferring or looking anything up")
it("assigns the user")                       // service.assign(ticket, "staff")
// close: meta { permissions: ["Special"] }
it("lets the author close the ticket")       // service.close(ticket, "en")
it("lets staff close another user's ticket")
it("rejects a user who is neither author nor staff")
// reopen: meta { permissions: ["Speak"] }
it("reopens a closed ticket")                // service.reopen(ticket, "en")
it("rejects an open ticket before checking the permission")
    // "I'm sorry, the ticket is already open!"; canModify not called
it("rejects a user who cannot modify the ticket")
```

- [ ] **Step 4: Edit and create.** Both have `instantDeferInDebug: false` and never defer, because a modal cannot follow a deferral. Neither checks for a cached guild.

```ts
// edit: meta { cooldown: 5, instantDeferInDebug: false }
it("shows the edit modal with the ticket's text")      // custom ID "ticket-edit#thread", title "Edit Ticket"
it("rejects a user who cannot modify the ticket")
it("rejects when the ticket does not exist")
// create: meta { cooldown: 30, instantDeferInDebug: false }
it("shows the create modal without a preset")          // custom ID "ticket-create", title "Create Ticket"
it("starts the whole preset")                          // presetService.startPreset(interaction, preset), preset has its id
it("rejects an unknown preset")                        // "I'm sorry, I could not find the preset!"
```

- [ ] **Step 5: Move and view.**

```ts
// move: meta {}. Order: defer, find, not open, permission, confirmation, move.
it("moves the ticket to the chosen channel in the user's language")
    // option named "channel"; language "kr" -> service.move(ticket, channel, "kr")
    // reply: formatAccept("Successfully moved the ticket to %s.", channel.toString())
it("asks for confirmation for 15 seconds")
    // askForConfirmation(interaction, { content: formatWarn("Are you sure you want to move this ticket to %s?", "<#target>") }, ["author"], 15, "en")
it("does nothing when the user declines")              // move not called; responder.reply not called
it("rejects a closed ticket before checking the permission")
it("rejects a user who is neither author nor staff")
it("replies with the reason when moving fails")
// view: meta { permissions: ["Special"] }
it("shows the ticket's embed")                         // presenter.buildUserEmbed(ticket, "en")
it("rejects a user who is neither author nor staff")
it("rejects when the ticket does not exist")
```

- [ ] **Step 6: List, assigned and presets.** Five entries per page. Each page gets its own embed, `EmbedBuilder.from(base)`, where `base` is one `EmbedCreator.createNormalEmbed({ author: interaction.user, color: interaction.member.displayColor })`.

Each ticket is a field:
- name: `` `${position}. ${ticket.title}` ``
- value: `` `${translate("ticketStatus")}: ${statusLabel} | ${hyperlink(translate("ticketGoToChannel"), url)}` ``

```ts
// list: meta { permissions: ["Special"] }
it("lists the user's own tickets")                     // listByAuthor("user", undefined); title "Tickets from username"
it("lets staff list another author's tickets")         // title names that author
it("rejects another author's tickets for a user who is not staff")
it("filters by status")                                // SupportTicketStatus.closed is passed through
it("rejects when there are no tickets")                // "I'm sorry, I could not find any tickets!"
it("numbers the second page from 6")
    // 7 tickets -> showPages pageCount 2, duration 120, users ["user"]; renderPage(2) has fields "6. ..." and "7. ..."
// assigned: meta { permissions: ["Special"] }. Staff only, checked before deferring.
it("lists tickets with the same number from different authors")
    // two tickets with id 1 -> renderPage(1) has 2 fields; title is exactly "Assigned Tickets"
it("filters by author and status")                     // listByAssignee("staff", { authorId: "a", status })
it("rejects a user who is not staff")
it("rejects when nothing is assigned")                 // the legacy `noTicketsAssigned` text
// presets: meta {}
it("lists the presets")                                // duration 90; description "**ID**: 1\nAccount Rebind"; title "Ticket Presets"
it("rejects when there are no presets")                // the legacy `noTicketPresetsExist` text
```

- [ ] **Step 7: The command and its autocomplete.**

```ts
// TicketCommand: meta { category: CommandCategory.general, examples: [], replyEphemeral: true }; contexts [Guild]; no `run`
// TicketAutocomplete
it("responds with the matching preset names")          // "reb" -> [{ name: "Account Rebind", value: "Account Rebind" }]
```

The descriptions and options of each subcommand move from the legacy `config` in `ticket.ts` into that subcommand's `data`, word for word, typo in `unassign` included ("Unassigns a yourself").

- [ ] **Step 8:** Run `pnpm vitest run General/ticket realTree`. Expected: PASS, including "has no validation errors".
- [ ] **Step 9: Delete the legacy strings.** Delete the three localization folders, then grep for `General/ticket/TicketLocalization` and `modals/General/ticket-`. Expected: no matches in `src` or `tests`.
- [ ] **Step 10:** Run the full verification, then hand over. The message must call out the fixes:

```
Migrate the ticket command

Fixes /ticket move, reopen, view, create with a preset, and assigned, which
always failed. /ticket move now also uses the user's language.
```

- [ ] **Step 11: Ask the user for a Discord smoke test** before the pull request: `/deploy` the command, then run `view`, `list`, `assigned`, `presets`, `reopen` on a closed ticket, `move` into a forum, and `create` with the preset. Two known gaps stay until step 3: moves into a text channel, and tickets with descriptions over 1,024 characters.
