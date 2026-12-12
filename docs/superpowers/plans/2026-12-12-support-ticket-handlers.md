# Support Ticket Handlers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the six remaining support ticket buttons and the `ticket-edit` modal to the DI handler model.

**Architecture:** Handlers get plain `DatabaseSupportTicket` data from `ISupportTicketService` and call the service for every rule and operation. `LegacySupportTicketService` rebuilds a `SupportTicket` from that data and delegates to it. Each task adds the service methods its handlers need.

**Tech Stack:** TypeScript, tsyringe, discord.js, i18next, Vitest, `mongodb-memory-server`.

**Spec:** `docs/superpowers/specs/2026-12-12-support-ticket-handlers-design.md`

## Global Constraints

- **Never `git commit`** or touch the git index. Each task ends with a hand-over; the user commits.
- Work on branch `refactor/di-support-tickets`, created from `master`.
- Copy `src/interactions/modals/Support Ticket/ticket-create.ts` (handler) and `tests/unit/interactions/modals/Support Ticket/ticket-create.test.ts` (test) as the patterns.
- Every constructor parameter has an explicit `@inject(token)`; public methods are on interfaces; method names are verb phrases.
- JSDoc is for consumers only; maintainer notes go in `//` comments.
- Test files contain no casts; casts live only in `tests/fakes/`. Use `.toBeUndefined()`.
- See each new test fail before implementing.
- Strings are copied verbatim from the legacy `*ENTranslation.ts` into `src/locales/en/<namespace>.json` with the same keys, and registered in `src/locales/resources.ts` under `en` only.
- Permission rejections use `interactionPipeline:noPermissionToExecuteCommand`.
- Meta, check order, custom IDs and reply texts match the legacy handler, apart from the two fixes in the spec.
- Each migrated file is added to the migrated-code override in `.oxlintrc.json`.
- Each migrated handler's legacy `Localization` folder under `src/localization/interactions/` is deleted; grep its class name first to confirm no other user.
- Verification: `pnpm type-check`, `pnpm lint`, `pnpm test` all pass (baseline: 879 tests), then `pnpm format`.

## Review Focus

- A ticket author who is not a bot owner clicks Edit: the modal opens (Task 3).
- Reopening a ticket closed more than a week ago: the reason is shown, nothing throws (Task 2).
- Nobody picks a channel within 30 seconds: nothing is moved and nothing else is sent (Task 4).
- After a move, the success message names the new thread, not the old one (Task 4).
- A button on a ticket that no longer exists: "could not find the ticket" (every task).

---

### Task 1: Ticket lookup, assign and unassign

**Files:**
- Modify: `src/services/tickets/ISupportTicketService.ts`, `src/services/tickets/LegacySupportTicketService.ts`
- Modify: `src/interactions/buttons/Support Ticket/assignSupportTicket.ts`, `unassignSupportTicket.ts`
- Create: `src/locales/en/assignSupportTicket.json`, `unassignSupportTicket.json`
- Create: `tests/fakes/fakeSupportTicket.ts` (export from `tests/fakes/index.ts`)
- Modify: `tests/fakes/fakeSupportTicketService.ts`
- Create: `tests/unit/interactions/buttons/Support Ticket/createSupportTicketTestContainer.ts`
- Test: `tests/unit/interactions/buttons/Support Ticket/assignSupportTicket.test.ts`, `unassignSupportTicket.test.ts`
- Test: `tests/unit/services/tickets/LegacySupportTicketService.test.ts`, `tests/integration/services/LegacySupportTicketService.int.test.ts`

**Interfaces:**
- Produces, on `ISupportTicketService`:
  - `findByThreadChannel(threadChannelId: Snowflake): Promise<DatabaseSupportTicket | null>`
  - `assign(ticket: DatabaseSupportTicket, userId: Snowflake): Promise<OperationResult>`
  - `unassign(ticket: DatabaseSupportTicket, userId: Snowflake): Promise<OperationResult>`
- Produces, in tests:
  - `createFakeSupportTicket(overrides?: Partial<DatabaseSupportTicket>): DatabaseSupportTicket`. Defaults: `id: 1`, `authorId: "author"`, `threadChannelId: "thread"`, `guildChannelId: "channel"`, `controlPanelMessageId: "panel"`, `trackingMessageId: "tracking"`, `title: "Broken"`, `description: "It does not work"`, `status: SupportTicketStatus.open`, `assigneeIds: []`, `createdAt: new Date(0)`.
  - `createFakeSupportTicketService()`: `findByThreadChannel` resolves a fake ticket; every operation resolves a success result.
  - `createSupportTicketTestContainer()`: resolves to `{ container, responder, service, prompt, formatter, [Symbol.asyncDispose] }`, with the fake responder, ticket service and prompt service registered.

- [ ] **Step 1:** `git switch -c refactor/di-support-tickets`
- [ ] **Step 2: Write the adapter tests**

Integration test, over `createTestDatabases({ mongo: true })` with `DatabaseManager.use(databases.instances)`, inserting with `DatabaseManager.aliceDb.collections.supportTicket.insert(createFakeSupportTicket())`. Start the databases in `beforeAll` with a `600_000` timeout.

```ts
it("finds a whole ticket by its thread channel", async () => {
    await expect(service.findByThreadChannel("thread")).resolves.toMatchObject({
        id: 1,
        authorId: "author",
        title: "Broken",
        status: SupportTicketStatus.open,
    });
});

it("resolves null when the channel has no ticket", async () => {
    await expect(service.findByThreadChannel("other")).resolves.toBeNull();
});
```

Unit test, with `vi.restoreAllMocks()` in `afterEach`:

```ts
it("assigns through SupportTicket, without a language", async () => {
    const assign = vi
        .spyOn(SupportTicket.prototype, "assign")
        .mockResolvedValue(createFakeSuccessResult());

    await new LegacySupportTicketService().assign(createFakeSupportTicket(), "u1");

    expect(assign).toHaveBeenCalledExactlyOnceWith("u1");
    expect(assign.mock.contexts[0]).toMatchObject({ id: 1, authorId: "author" });
});
```

Plus the same test for `unassign`.

- [ ] **Step 3: Write the handler tests** (`assignSupportTicket.test.ts`; `unassignSupportTicket.test.ts` is its mirror with `unassign`, `unassignSupportTicket#thread` and the unassign strings)

```ts
it("keeps the legacy meta", ...)          // { cooldown: 5, replyEphemeral: true }

it("assigns the user and replies success", async () => {
    // customId "assignSupportTicket#thread", user id "u1"
    expect(service.findByThreadChannel).toHaveBeenCalledExactlyOnceWith("thread");
    expect(service.assign).toHaveBeenCalledExactlyOnceWith(ticket, "u1");
    // content: formatter.formatAccept("Successfully assigned you to the ticket.")
    expect(responder.deferReply).toHaveBeenCalledBefore(service.findByThreadChannel);
});

it("rejects when the ticket does not exist", ...)
    // formatReject("I'm sorry, I could not find the ticket!"); assign not called

it("replies with the reason when assigning fails", ...)
    // createFakeFailureResult("why") ->
    // formatReject("I'm sorry, I could not assign you to the ticket: %s.", "why")
```

- [ ] **Step 4:** Run `pnpm vitest run "Support Ticket" LegacySupportTicketService`. Expected: the new tests FAIL (methods and classes missing).
- [ ] **Step 5: Implement the three service methods.** `findByThreadChannel` calls `supportTicket.getFromChannel(id)` with no projection. `assign`/`unassign` call the method on `new SupportTicket(ticket)`, passing only the user ID.
- [ ] **Step 6: Migrate the two buttons** to `AssignSupportTicketButton` and `UnassignSupportTicketButton`, injecting `supportTicketService`, `interactionResponder`, `i18n`, `messageFormatter`. Add the JSON files, resources and lint entries; delete the two `Localization` folders.
- [ ] **Step 7:** Run the Global Constraints verification. Expected: all pass.
- [ ] **Step 8: Hand over.** Suggested message:

```
Migrate the assign and unassign support ticket buttons

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

Include the spec and this plan in this commit or in one before it.

---

### Task 2: Close and reopen

**Files:**
- Modify: the two service files, `closeSupportTicket.ts`, `reopenSupportTicket.ts`, the fake service
- Create: `src/locales/en/closeSupportTicket.json`, `reopenSupportTicket.json`
- Test: `closeSupportTicket.test.ts`, `reopenSupportTicket.test.ts`, the adapter unit test

**Interfaces:**
- Consumes: Task 1's service lookup, fakes and test container.
- Produces, on `ISupportTicketService`:
  - `close(ticket: DatabaseSupportTicket, language: Language): Promise<OperationResult>`
  - `reopen(ticket: DatabaseSupportTicket, language: Language): Promise<OperationResult>`

- [ ] **Step 1: Write the tests.** Adapter: `close` and `reopen` delegate with `("kr")`, spied as in Task 1. Handlers:

```ts
// close
it("keeps the legacy meta", ...)                              // { replyEphemeral: true }
it("lets the author close the ticket", ...)                   // close(ticket, "en"); formatAccept("Successfully closed the ticket.")
it("lets staff close another user's ticket", ...)             // member role testConfig.verifyPerm[0], via createFakeMember/createFakeRole
it("rejects a user who is neither author nor staff", ...)     // formatReject("I'm sorry, you do not have the permission to execute this command."); close not called
it("rejects when the ticket does not exist", ...)
it("replies with the reason when closing fails", ...)         // formatReject("I'm sorry, I was unable to close the ticket: %s.", "why")
it("does nothing outside a cached guild", ...)                // guild: null -> deferReply and service not called

// reopen
it("keeps the legacy meta", ...)                              // { replyEphemeral: true }
it("reopens a closed ticket", ...)                            // canModify true; reopen(ticket, "en"); formatAccept("Successfully reopened the ticket.")
it("rejects an open ticket", ...)                             // formatReject("I'm sorry, this ticket is not closed!")
it("rejects a user who cannot modify the ticket", ...)        // canModify false -> permission rejection
it("rejects when the ticket does not exist", ...)
it("replies with the reason when reopening fails", ...)       // formatReject("I'm sorry, I was unable to reopen the ticket: %s.", "too old")
```

Reopen needs `canModify`, so this task also adds it, with Task 3 consuming it:
`canModify(ticket: DatabaseSupportTicket, userId: Snowflake): boolean`, delegating to `SupportTicket.prototype.canModify`. The fake returns `true` by default. Adapter test: the author can, a stranger cannot, `Config.botOwners[0]` can.

- [ ] **Step 2:** Run the new tests. Expected: FAIL.
- [ ] **Step 3: Implement `close`, `reopen`, `canModify`** in the adapter.
- [ ] **Step 4: Migrate the two buttons** (`CloseSupportTicketButton`, `ReopenSupportTicketButton`). `close` also injects `config` for `verifyPerm` and checks `authorId` itself, as the legacy handler does. `reopen` checks `status`, then `canModify`, and passes `result.reason` on failure (spec, bug fix).
- [ ] **Step 5:** Verify. Expected: all pass.
- [ ] **Step 6: Hand over.** Suggested message:

```
Migrate the close and reopen support ticket buttons

A failed reopen now shows its reason. Before, the message had an unfilled
placeholder, so formatting threw and users got the generic error reply.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

---

### Task 3: Edit button and modal

**Files:**
- Modify: the two service files, `editSupportTicket.ts`, `src/interactions/modals/Support Ticket/ticket-edit.ts`, the fake service
- Create: `src/locales/en/editSupportTicket.json`, `ticketEdit.json`
- Test: `editSupportTicket.test.ts`, `tests/unit/interactions/modals/Support Ticket/ticket-edit.test.ts`, the adapter unit test

**Interfaces:**
- Consumes: `findByThreadChannel`, `canModify`.
- Produces: `edit(ticket: DatabaseSupportTicket, title: string, description: string, language: Language): Promise<OperationResult>`

- [ ] **Step 1: Write the tests.** Adapter: `edit` delegates with `(title, description, language)`. Handlers:

```ts
// editSupportTicket
it("keeps the legacy meta", ...)   // { cooldown: 5, replyEphemeral: true, instantDeferInDebug: false }
it("shows the modal filled with the ticket", ...)
    // showModal once; modal.toJSON(): custom_id "ticket-edit#thread", title "Edit Ticket",
    // inputs "title" (value "Broken", max_length 100) and
    // "description" (value "It does not work", max_length 1500); deferReply not called
it("asks the service whether the user can modify", ...)   // canModify(ticket, "author")
it("rejects when the ticket does not exist", ...)
    // formatReject("I'm sorry, I could not find the ticket that is associated to this channel!")
it("rejects a closed ticket", ...)                        // formatReject("I'm sorry, the ticket is not open!")
it("rejects a user who cannot modify the ticket", ...)    // permission rejection; showModal not called

// ticket-edit modal
it("keeps the legacy meta", ...)                          // { replyEphemeral: true }
it("edits the ticket and replies success", ...)           // edit(ticket, "New", "Text", "en"); formatAccept("Successfully edited your ticket.")
it("rejects when the ticket does not exist", ...)
it("returns the typed text when editing fails", ...)      // formatReject(<editTicketFailed>, "New", "Text")
```

The author fix itself is pinned by two tests together: the integration test (the lookup loads `authorId`) and the adapter test (the author can modify).

- [ ] **Step 2:** Run the new tests. Expected: FAIL.
- [ ] **Step 3: Implement `edit`** in the adapter.
- [ ] **Step 4: Migrate the button and modal** (`EditSupportTicketButton`, `TicketEditModal`). The modal is built with discord.js builders as `createSupportTicket.ts` does, and neither handler defers. In `ticketEdit.json`, `editTicketFailed` is the legacy string with each `blockQuote("%s")` written as `> %s`, keeping the stray quote before `Description`.
- [ ] **Step 5:** Verify. Expected: all pass.
- [ ] **Step 6: Hand over.** Suggested message:

```
Migrate the support ticket edit button and modal

Ticket authors can use the Edit button again. The old lookup did not load the
author, so only bot owners passed the permission check.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

---

### Task 4: Move button and channel picker

**Files:**
- Modify: `src/discord/IPromptService.ts`, `src/discord/LegacyPromptService.ts`, the two service files, `moveSupportTicket.ts`
- Modify: `tests/fakes/fakePromptService.ts`, the fake service, `tests/fakes/fakeChannel.ts`, `tests/fakes/fakeInteractions.ts`
- Create: `src/locales/en/moveSupportTicket.json`
- Test: `moveSupportTicket.test.ts`, `tests/unit/discord/LegacyPromptService.test.ts`, the adapter unit test

**Interfaces:**
- Consumes: `findByThreadChannel`, the test container (which already registers the fake prompt).
- Produces:
  - `IPromptService.askForChannel(interaction: RepliableInteraction, options: InteractionReplyOptions, channelTypes: ChannelType[], allowedUserIds: Snowflake[], durationSeconds: number): Promise<ChannelSelectMenuInteraction | null>`; the fake resolves `null`
  - `ISupportTicketService.move(ticket: DatabaseSupportTicket, channel: TextChannel | ForumChannel, language: Language): Promise<TicketMoveResult>`, where `TicketMoveResult` is `{ readonly result: OperationResult; readonly threadChannelId: Snowflake }`; the fake resolves success with `"new-thread"`
  - `createFakeTextChannel(id): TextChannel` (passes `instanceof TextChannel`)
  - `createFakeChannelSelectMenu({ channels, user? }): ChannelSelectMenuInteraction`

- [ ] **Step 1: Write the tests.** Prompt: `askForChannel` forwards all five arguments to `SelectMenuCreator.createChannelSelectMenu` unchanged and returns its result. Adapter:

```ts
it("returns the thread the ticket moved to", ...)
    // spy on SupportTicket.prototype.move; in its implementation set this.threadChannelId = "new-thread"
    // expects threadChannelId "new-thread", and the input ticket still "thread"
```

Handler:

```ts
it("keeps the legacy meta", ...)                          // { cooldown: 30, replyEphemeral: true }
it("asks for a text or forum channel for 30 seconds", ...)
    // askForChannel(interaction, { content: formatWarn("Please select a channel to move the ticket to.") },
    //   [ChannelType.GuildText, ChannelType.GuildForum], ["author"], 30)
it("moves the ticket and names the new thread", ...)
    // deferUpdate(selection) before move(ticket, channel, "en");
    // formatAccept("Successfully moved the ticket to %s.", "<#new-thread>")
it("does nothing when nobody picks a channel", ...)       // move and reply not called
it("does nothing for another kind of channel", ...)       // selection holds createFakeChannel({ type: GuildVoice })
it("rejects a user who is neither author nor staff", ...) // askForChannel not called
it("rejects when the ticket does not exist", ...)
it("replies with the reason when moving fails", ...)      // formatReject("I'm sorry, I could not move the ticket: %s.", "why")
it("does nothing outside a cached guild", ...)
```

`ticketIsNotOpen` is unused by the legacy handler, so it is not copied.

- [ ] **Step 2:** Run the new tests. Expected: FAIL.
- [ ] **Step 3: Implement `askForChannel` and `move`.** Extend the `//` note on `LegacyPromptService` to name `SelectMenuCreator`. `move` reads `threadChannelId` back from the `SupportTicket` it built.
- [ ] **Step 4: Migrate the button** (`MoveSupportTicketButton`), acknowledging the selection with `responder.deferUpdate` and keeping the legacy `instanceof` channel check.
- [ ] **Step 5:** Verify, then `pnpm build`. Expected: all pass.
- [ ] **Step 6: Hand over.** Suggested message:

```
Migrate the move support ticket button

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

Suggest a Discord smoke test of all seven interactions, noting that `node --inspect dist/main.js` shares the production databases.
