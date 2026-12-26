# Support Ticket Split (ticket domain, step 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `SupportTicket` class with an injectable service, repository writes, a presenter and a thread gateway, then delete it.

**Architecture:** `SupportTicketService` holds the rules and the order of the steps. It writes through `ISupportTicketRepository` and reaches Discord only through a new `ISupportTicketThreadGateway`, which owns the threads and messages of a ticket. The gateway gets its embeds and buttons from `ISupportTicketPresenter`. `ISupportTicketService` keeps its signatures, so no handler changes.

**Tech Stack:** TypeScript, tsyringe, discord.js 14, MongoDB, i18next, Vitest, `mongodb-memory-server`.

**Spec:** `docs/superpowers/specs/2026-12-12-ticket-domain-design.md` (Step 3 and "Kept as is")

## Global Constraints

- **Never `git commit`** or touch the git index. Each task ends with a hand-over and a suggested commit message; the user commits.
- Work on branch `refactor/di-ticket-split`, created from `master`.
- `src/services/` holds business logic; `src/discord/` turns results into what users see. Feature files go in the feature's subfolder.
- Shared logic is injected behind an interface, never a plain function. Pass plain values, not whole interactions.
- Every constructor parameter has an explicit `@inject(token)`. Public methods are on interfaces. Method names are verb phrases. Optional inputs use `Nullish<T>`. Members of new enums are PascalCase.
- JSDoc is for consumers only; maintainer notes go in `//` comments.
- Test files contain no casts; casts live only in `tests/fakes/`. No `vi.mock`.
- See each new test fail before implementing.
- New classes are exported from their folder's `index.ts`, which is what registers them.
- Strings go to `src/locales/en/` only, copied verbatim from `SupportTicketENTranslation`. New namespaces are added to `src/locales/resources.ts`.
- Check order, texts, colors, emojis, button IDs and audit log reasons match `SupportTicket`, apart from the fixes listed here and in the spec.
- Verification for every task: `pnpm type-check`, `pnpm lint` and `pnpm test` all pass (baseline: 1,109 tests), then `pnpm format`. Type-check and lint can run at the same time.

## Differences from the spec

Approved by the user on 2026-12-26, and recorded in the spec:

- **Added fix: quiet tickets.** Discord archives inactive threads by itself, and rejects changes in an archived thread (error 50083). The gateway unarchives a thread before it edits or locks it. This covers two cases:
  - Closing a ticket whose staff thread is archived. Seen by the user: the stack trace ends in `staffThreadChannel.setLocked` in `SupportTicket.close`. By then the ticket is saved as closed, its messages are updated and the user thread is locked, so only the staff thread stays unlocked, but the user gets the generic error.
  - Editing the control panel message in an archived user thread, when assigning, unassigning, editing or closing. Not seen, but Discord documents the error for it. The change is saved, and the messages keep showing the old state.
- **Added fix: leftover threads.** If the database throws while a ticket is created or moved, the new thread stays behind. The service removes it, then lets the error through.
- **`createFakeSupportTicket` stays.** The spec lists it for deletion, but it returns a plain `DatabaseSupportTicket` that about 20 test files use.
- **The reopen rule gets its own small class.** The service and the presenter both need to know whether a ticket can still be reopened, so it is an injected `ISupportTicketPolicy`.

## Decisions within the spec

- **Moving into a text channel:** the control panel message is the same as in a new ticket: the warning text, the embed, the buttons, and pinned. If it cannot be posted, or the author cannot be added, the new thread is deleted and the move fails with "could not create a thread in the designated channel". A half-made private thread would lock the author out.
- **Long descriptions** split at the last whitespace within 1,024 characters, or at 1,024 if there is none, never inside a surrogate pair. No text is lost. The extra fields are named `\u200b`.
- **A write that matches no ticket** counts as a failure, with the reason "could not save the ticket".

## Review Focus

- The user thread or the staff thread is already archived when a ticket is closed, edited, assigned or reopened (Tasks 3 and 4).
- A description of exactly 1,024, 1,025 and 1,500 characters, with and without spaces, and with an emoji across the limit (Task 1).
- A move into a text channel when the author has left the server: no leftover thread, the ticket stays where it was (Tasks 3 and 4).
- Two authors with the same ticket number: every write changes only the right one (Task 2).
- A ticket closed just under and just over seven days ago (Task 1).

---

### Task 1: The real presenter

**Files:**
- Create: `src/services/tickets/ISupportTicketPolicy.ts`, `src/services/tickets/SupportTicketPolicy.ts`
- Create: `src/discord/tickets/SupportTicketPresenter.ts`, `src/locales/en/supportTicket.json`
- Modify: `src/discord/tickets/ISupportTicketPresenter.ts`, `src/dependencies/tokens.ts`, `src/locales/resources.ts`, the `index.ts` of `src/services` and `src/discord`
- Create: `tests/fakes/fakeSupportTicketPolicy.ts`; modify `fakeSupportTicketPresenter.ts`, `index.ts`
- Test: `tests/unit/services/tickets/SupportTicketPolicy.test.ts`; rename `LegacySupportTicketPresenter.test.ts` to `SupportTicketPresenter.test.ts` and extend it
- Delete: `src/discord/tickets/LegacySupportTicketPresenter.ts`

**Interfaces (produced):**

```ts
interface ISupportTicketPolicy {
    canReopen(ticket: DatabaseSupportTicket): boolean; // closed at most 7 days ago
}

// ISupportTicketPresenter gains
buildStaffEmbed(ticket: DatabaseSupportTicket): EmbedBuilder;
buildControlPanelButtons(ticket: DatabaseSupportTicket, language: Language): ActionRowBuilder<ButtonBuilder>[];
buildTrackingButtons(ticket: DatabaseSupportTicket): ActionRowBuilder<ButtonBuilder>[];
```

Token: `supportTicketPolicy`. `supportTicketPresenter` now resolves to `SupportTicketPresenter`.

- [ ] **Step 1: Write the failing tests**
  - Policy, with fake timers: exactly 7 days is `true`, 7 days and 1 ms is `false`, no `closedAt` is `false`.
  - User embed: title, footer with status, footer with a preset ID, color (`LuminousVividPink` open, `Purple` closed), timestamp, and all fields in order, with and without `closedAt` and assignees.
  - User embed descriptions, per the Review Focus lengths: each field is at most 1,024 characters, the joined values equal the description, only the first is named "Description".
  - Staff embed: `Green` when open, description cut to 248 characters plus `...` only above 250.
  - Control panel buttons: open; closed and reopenable; closed and too old. Compare the full JSON.
  - Tracking buttons: the same three cases, two rows when open.
  - The existing modal and list tests keep passing unchanged.
- [ ] **Step 2: Run them and see them fail.** `pnpm test SupportTicketPresenter SupportTicketPolicy`. Expected: FAIL.
- [ ] **Step 3: Implement.** `supportTicket.json` holds every key of `SupportTicketENTranslation`, plus `controlPanelNotice` ("You may control your ticket from this message or slash commands."), `invalidChannel` ("Invalid channel") and `cannotSaveTicket` ("could not save the ticket"). `embedTicketFromPreset` uses `{{presetId}}`; `ticketMovedNotice` keeps `%s` for the message formatter. The staff embed and the tracking buttons are always English.
- [ ] **Step 4: Run the full verification.** Expected: all pass.
- [ ] **Step 5: Hand over.** Suggested message: "Render support tickets without SupportTicket", with the body "Fixes tickets with a description over 1,024 characters."

### Task 2: Repository writes

**Files:**
- Modify: `src/repositories/ISupportTicketRepository.ts`, `src/repositories/SupportTicketRepository.ts`, `src/repositories/index.ts`, `tests/fakes/fakeSupportTicketRepository.ts`
- Test: `tests/integration/repositories/SupportTicketRepository.int.test.ts`

**Interfaces (produced):**

```ts
// Both fields are needed, because ticket numbers are only unique per author.
type TicketKey = Pick<DatabaseSupportTicket, "authorId" | "id">;
type TicketLocation = Pick<DatabaseSupportTicket, "guildChannelId" | "threadChannelId" | "controlPanelMessageId">;

// ISupportTicketRepository gains. Each write returns whether it was saved.
getNextTicketId(authorId: Snowflake): Promise<number>; // the author's ticket count + 1
insertTicket(ticket: DatabaseSupportTicket): Promise<boolean>;
markClosed(key: TicketKey, closedAt: Date): Promise<boolean>;
markOpen(key: TicketKey): Promise<boolean>; // also removes closedAt
updateDetails(key: TicketKey, title: string, description: string): Promise<boolean>;
updateLocation(key: TicketKey, location: TicketLocation): Promise<boolean>;
addAssignee(key: TicketKey, userId: Snowflake): Promise<boolean>;
removeAssignee(key: TicketKey, userId: Snowflake): Promise<boolean>;
```

- [ ] **Step 1: Write the failing tests** against `mongodb-memory-server`:
  - Each update runs with a second author's ticket of the same number inserted first. The right ticket changes, the other is untouched. This replaces the move test in `LegacySupportTicketService.int.test.ts`.
  - Each update of a missing ticket returns `false`.
  - `markOpen` leaves no `closedAt` key. `addAssignee` twice stores the user once, and returns `true` both times.
  - `getNextTicketId` counts only that author. `insertTicket` does not add `_id` to its input.
- [ ] **Step 2: Run them and see them fail.** `pnpm test SupportTicketRepository`. Expected: FAIL.
- [ ] **Step 3: Implement.** A write is saved when it is acknowledged and, for updates, `matchedCount` is 1.
- [ ] **Step 4: Run the full verification.** Expected: all pass.
- [ ] **Step 5: Hand over.** Suggested message: "Write support tickets through the repository"

### Task 3: Thread gateway

**Files:**
- Create: `src/discord/tickets/ISupportTicketThreadGateway.ts`, `src/discord/tickets/SupportTicketThreadGateway.ts`
- Modify: `src/discord/index.ts`, `src/dependencies/tokens.ts`
- Create: `tests/fakes/fakeTicketThreads.ts` (a client with the user, staff and target channels, whose threads and messages record what happens to them, and reject edits and locks while archived), `tests/fakes/fakeSupportTicketThreadGateway.ts`; modify `index.ts`
- Test: `tests/unit/discord/tickets/SupportTicketThreadGateway.test.ts`

**Interfaces:**
- Consumes: the presenter methods of Task 1, `TicketLocation` of Task 2, `IMessageFormatter.formatWarn`, `II18nService`, the `discordClient` token.
- Produces, under the token `supportTicketThreadGateway`:

```ts
type NewTicketMessages = TicketLocation & Pick<DatabaseSupportTicket, "trackingMessageId">;

interface ISupportTicketThreadGateway {
    // Creating. null when a ticket channel is missing or not a text channel.
    openThread(authorId: Snowflake, ticketId: number, language: Language): Promise<NewTicketMessages | null>;
    publishTicket(ticket: DatabaseSupportTicket, language: Language): Promise<void>;
    discardMessages(messages: NewTicketMessages): Promise<void>;

    // Changing.
    hasUserThread(ticket: DatabaseSupportTicket): Promise<boolean>;
    hasStaffThread(ticket: DatabaseSupportTicket): Promise<boolean>;
    updateMessages(ticket: DatabaseSupportTicket, language: Language): Promise<boolean>; // false when a message is missing
    closeThreads(ticket: DatabaseSupportTicket): Promise<void>;
    reopenThreads(ticket: DatabaseSupportTicket): Promise<void>;

    // Moving. null when the thread cannot be set up.
    createMovedThread(ticket: DatabaseSupportTicket, channel: TextChannel | ForumChannel, language: Language): Promise<TicketLocation | null>;
    discardMovedThread(location: TicketLocation): Promise<void>;
    retireThread(ticket: DatabaseSupportTicket, newThreadChannelId: Snowflake, language: Language): Promise<void>;
}
```

- [ ] **Step 1: Write the failing tests**
  - `openThread`: a private, non-invitable thread named `Ticket #<id> (<author>)`, a "Please wait..." message in it and in the staff channel, and the four IDs. `null` when either channel is missing.
  - `publishTicket`: edits and pins the control panel, edits the tracking message, starts "`<thread name>` - Staff Discussion", then adds the author.
  - `updateMessages`: edits both messages, and `false` when either is missing. An archived user thread is unarchived first.
  - `closeThreads`: locks, then archives both threads. An archived but unlocked thread is unarchived first, tested for the user thread and for the staff thread alone (the reported error). A thread that is already locked and archived is left alone.
  - `reopenThreads`: unarchives, then unlocks both.
  - `createMovedThread` into a forum: a public thread whose starter message is the control panel, with the thread ID as message ID. No other message, no pin, no added member.
  - `createMovedThread` into a text channel: a private thread, a pinned control panel message whose own ID is returned, buttons with the **new** thread ID, and the author added. If posting or adding fails, the thread is deleted and it returns `null`.
  - `retireThread`: posts the notice with a mention of the **new** thread in the old one, then locks and archives it.
- [ ] **Step 2: Run them and see them fail.** `pnpm test SupportTicketThreadGateway`. Expected: FAIL.
- [ ] **Step 3: Implement**, with the client typed as the narrow part that is used, like `DiscordGateway`. Failed fetches count as missing.
- [ ] **Step 4: Run the full verification.** Expected: all pass.
- [ ] **Step 5: Hand over.** Suggested message: "Add a gateway for support ticket threads"

### Task 4: The real service, and the end of `SupportTicket`

**Files:**
- Create: `src/services/tickets/SupportTicketService.ts`
- Modify: `src/services/index.ts`, `src/database/AliceDBCollection.ts` (drop the `supportTicket` entry)
- Test: `tests/unit/services/tickets/SupportTicketService.test.ts` (takes over the `resolveTicket` and `canModify` tests)
- Delete:
  - `src/database/utils/aliceDb/SupportTicket.ts`
  - `src/database/managers/aliceDb/SupportTicketCollectionManager.ts`
  - `src/services/tickets/LegacySupportTicketService.ts` and its unit and integration tests
  - `src/localization/database/utils/aliceDb/SupportTicket/`
  - `tests/fakes/fakeTicketMoveTarget.ts` and its export

**Interfaces:**
- Consumes: the repository (Task 2), the gateway (Task 3), the policy (Task 1), `II18nService`, `IConfigService.botOwners`.
- Produces: `ISupportTicketService`, unchanged.

- [ ] **Step 1: Write the failing tests**, with fakes and no container:
  - Each failure reason, and that nothing after it runs: not open, already open, too old to reopen, missing user thread, missing staff thread, already assigned, not assigned, cannot create the thread, cannot save the ticket, missing message after assign, unassign and move.
  - Check order: `reopen` checks open, then the age, then the threads. `close` checks open, then the threads.
  - `create`: opens, inserts, publishes. When the insert returns `false` or throws, the messages are discarded; a throw is passed on.
  - `move`: creates, saves the location, retires the old thread, updates the messages with the new location, and returns the new thread ID. When saving returns `false` or throws, the new thread is discarded and the old one is not retired. A failed move returns the old thread ID, except when only the message update failed.
  - `close` saves, updates the messages, then closes the threads. `reopen` saves, reopens the threads, then updates the messages. Neither fails when the message update returns `false`, as today.
  - `assign` and `unassign` pass the new assignees to `updateMessages` in English, and leave the given ticket unchanged.
  - `canModify`: the author, a bot owner from the injected config, and a stranger.
- [ ] **Step 2: Run them and see them fail.** `pnpm test SupportTicketService`. Expected: FAIL.
- [ ] **Step 3: Implement.** Changes are made on copies (`{ ...ticket, status }`). The result objects come from two private methods of the service, because `Manager`'s are protected.
- [ ] **Step 4: Delete the files above**, then run `git grep -nE "aliceDb/SupportTicket\"|SupportTicketCollectionManager|LegacySupportTicket|SupportTicketLocalization|collections\.supportTicket\b" -- src tests`. Expected: no output.
- [ ] **Step 5: Run the full verification**, and `pnpm build`. Expected: all pass.
- [ ] **Step 6: Hand over.** Suggested message: "Replace SupportTicket with an injectable service", with the body listing the fixes: moves into a text channel, the notice that linked to the old thread, changes to tickets whose thread was archived, leftover threads, and failures shown as "undefined".

---

## After the tasks

- [x] Record the differences above in the spec's step 3.
- [x] One review of the whole branch by a fresh reviewer, then fixes, each with a test seen failing first.
- [ ] Discord smoke test by the user:
  - create a ticket, one with a description over 1,024 characters
  - edit, assign, unassign, close and reopen it, from the buttons and from `/ticket`
  - move it into a text channel, then into a forum
  - archive the user thread by hand, then press Assign on the staff message. Then archive only the staff discussion thread, and press Close
- [ ] Known limit, unchanged: more than about 20 assignees do not fit in the assignee field. A preset assigns everyone with the verifying staff role.
