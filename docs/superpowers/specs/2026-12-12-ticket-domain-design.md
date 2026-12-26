# Ticket domain — design

Date: 2026-12-12
Status: Approved (2026-12-12)

Follows the phase 1 spec (`2026-12-05-di-foundation-design.md`) and the support ticket handlers
spec (`2026-12-12-support-ticket-handlers-design.md`), and keeps their conventions.

## Intent

Finish moving the support ticket domain to the new model, so that all of it is testable and
none of it depends on the legacy active-record classes. By the end, the `SupportTicket` class
no longer exists (user decision). Bugs found along the way are fixed as each handler migrates,
each with a test that is seen failing first (user decision).

## Goals

- Migrate every remaining ticket handler: `/ticket` and its 11 subcommands, the `ticket`
  autocomplete, the `createSupportTicketWithPreset` button, the `ticket-create-with-preset` modal,
  and the six Support Ticket Guide buttons.
- Read tickets and presets through repositories that return whole plain documents.
- Replace `SupportTicket`, `SupportTicketPreset`, their collection managers, the preset processor
  classes and `LegacySupportTicketService` with injectable services and repositories, then delete
  them.
- Move every ticket string to i18next (`en` only, as before), and delete the ticket
  `Localization` classes.
- Fix the bugs listed under each step.

## Non-goals

- The moderation managers (`PunishmentManager` and its subclasses). They come next.
- Porting the prompt service's collectors. Paging and the string select menu wrap the existing
  creators, like the confirmation and channel prompts already do.
- Adding permission checks to the assign and unassign buttons.
- Renaming `IPromptService` to `IUserPromptService`. It is deferred.

## Anti-goals

- Any visible change other than bug fixes. Permissions, cooldowns, ephemeral replies, reply
  texts and check order stay as they are.
- A bug found later that is not listed here is fixed in the step that migrates its code, with a
  test seen failing first. Its commit message calls out the change, and it is added to the
  handover.
- Two live implementations of the same ticket logic. During steps 1 and 2, new interfaces get
  temporary `Legacy*` adapters over the old classes. They are deleted when the real
  implementation lands.

## Approaches

- **A. Grow the temporary adapter.** Every new lookup goes onto `LegacySupportTicketService`, and
  repositories arrive in the final split. It follows the handlers-first order exactly, but every
  lookup is written twice.
- **B. Real repositories for reads from the start (chosen).** Ticket and preset repositories
  arrive with the first handler that needs them. The adapter keeps only the actions until the
  split. Nothing is thrown away, and three of the fixes are about what gets loaded, which a
  repository that returns whole documents settles.

## Design

Three pull requests, in this order. Each one leaves the bot working.

### Where files live

Decided by the user on 2026-12-25, for all steps:

- `src/services/` holds business logic. `src/discord/` turns its results into Discord output that
  users can see.
- General Discord tools stay at the top of `src/discord/`. A file about one feature goes in that
  feature's subfolder, such as `src/discord/tickets/`, named like its folder in `src/services/`.
- What handlers share is injected behind an interface, never a plain function that a test can only
  replace with `vi.mock`.

### Step 1: `/ticket` and its autocomplete

**Repositories** (in `src/repositories`, over `dependencyTokens.aliceDb`, with integration tests
against `mongodb-memory-server`):

- `ISupportTicketRepository` over `supportticket`. It has intent-named reads, each returning
  whole documents:
  - find by thread channel
  - find by author and ticket ID
  - list by author, with an optional status
  - list the tickets assigned to a user, with an optional author and status
  - Lists are sorted newest first, as today.
- `ISupportTicketPresetRepository` over `supportticketpreset`:
  - find by ID
  - find by name
  - list all
  - search names for autocomplete: case-insensitive, at most 25, an invalid pattern returns
    nothing. The user's text stays a regular expression, as today.

**Presentation.** An `ISupportTicketPresenter` in `src/discord` renders a ticket for Discord:

- the user embed
- the modal that creates or edits a ticket
- the pages of a ticket list

In this step its implementation is a `Legacy*` adapter that gets the user embed, status and thread
link from `SupportTicket`. Step 3 replaces it.

**Preset start.** An `ISupportTicketPresetService` with one operation, starting a preset for an
interaction. In this step its implementation is a `Legacy*` adapter over
`SupportTicketPreset.createProcessor(...).process(...)`. Step 2 replaces it.

**Prompt service.** `IPromptService` gains paging, wrapping
`MessageButtonCreator.createLimitedButtonBasedPaging`.

**Handlers.**

- The command, 11 subcommands and the autocomplete become class handlers together, because the
  router rejects a half-migrated tree.
- The registered command must stay as it is: the same options, choices, descriptions and
  contexts, guild-only and ephemeral.
- Each subcommand keeps its own meta:
  - `assign`: cooldown 5
  - `assigned`: `Special`
  - `close`: `Special`
  - `create`: cooldown 30, no instant defer
  - `edit`: cooldown 5, no instant defer
  - `list`: `Special`
  - `move`: none
  - `presets`: none
  - `reopen`: `Speak`
  - `unassign`: cooldown 5
  - `view`: `Special`
- **Ticket lookup.** One shared rule: if both `author` and `id` are given, look up by author and
  ID; otherwise look up by the current channel. `ISupportTicketService.resolveTicket`
  holds it.
- **Permissions.** As today:
  - `assign`, `unassign` and `assigned` require staff (`verifyPerm`).
  - `close`, `move`, `view`, and `list` for someone else's tickets, let the author or staff
    through.
  - `edit` and `reopen` use `canModify`.
  - Rejections use the same `interactionPipeline` text as the migrated buttons.
- `/ticket edit` opens the already-migrated `ticket-edit` modal.
- `/ticket create` without a preset opens the already-migrated `ticket-create` modal. With a
  preset, it goes through `ISupportTicketPresetService`.
- The duplicated `deferReply` calls in `assign`, `unassign` and `view` are dropped. They have no
  visible effect.

**Already migrated handlers.** The seven support ticket buttons and the edit modal look tickets
up through the repository. `ISupportTicketService.findByThreadChannel` is removed.

**Strings.**

- They move to a `ticket` namespace.
- `TicketLocalization` is deleted.
- The unused `src/localization/interactions/modals/General/ticket-{edit,create}` folders are
  deleted.

**Fixes:**

- **`/ticket move` always fails.** It reads an option named `name`, but the option is `channel`.
  It also loads too few fields to move the ticket. The fix reads `channel` and uses the whole
  ticket. It also passes the user's language to the move, as the migrated Move button does.
  Today it passes none, so the re-posted control panel is in English.
- **`/ticket reopen` never reopens.** It rejects tickets that are not open, then asks to reopen.
  The fix rejects open tickets instead, before the permission check. The rejection uses a new
  `ticketIsOpen` string: "I'm sorry, the ticket is already open!".
- **`/ticket view` fails.** It loads only the ID, author and status, then renders the whole
  embed. The fix uses the whole ticket.
- **`/ticket create preset:` fails.** It loads the preset without its ID. The fix uses the whole
  preset.
- **`/ticket assigned` fails** whenever the user has assigned tickets. It formats a title that
  has no placeholder with the username. It also keys tickets by their per-author number, so
  tickets with the same number from different authors overwrite each other. The fix keeps the
  title "Assigned Tickets" without formatting, and lists every ticket. `list` stops keying by
  number too.
- **A move can overwrite another author's ticket.** `move` updates the record matched by the
  ticket ID alone, but ticket IDs are only unique per author. The fix matches the author too, as
  every other write does. Moved here from step 3, because `/ticket move` works from this step on.
- **`/ticket edit` opens the form for a closed ticket**, and submitting it then fails (found in
  step 1). The fix rejects a ticket that is not open before the permission check, like the Edit
  button.

### Step 2: presets and the guide

Changed with the user's approval on 2026-12-25, when this step was planned. The text below
includes the changes:

- The guide buttons share an injected presenter instead of a pure function.
- `ISupportTicketPresetService` is removed instead of made real. A registry finds the processor
  of a preset, and the handlers show its modal.
- The account rebind checks are a service, apart from the processor that has the modal and texts.

**Preset processors.**

- They become injectable classes behind an `ITicketPresetProcessor` interface, one per preset ID.
  They build the modal and turn a submission into a ticket or a rejection text. An
  `ITicketPresetProcessorRegistry` finds the one for a preset ID.
- An unknown preset ID still throws, which ends in the generic error reply.
- The account rebind checks move to an `IAccountRebindService`, which gets these injected:
  - player lookup: `DroidHelper.getPlayer`, behind a service
  - bind lookup: a new user bind repository over `userbind` in Elaina DB, with an intent-named
    method that finds the Discord ID bound to a UID
  - the staff role, read from the injected config (`verifyPerm[2]`)
- Its checks get unit tests: player not found, wrong email, account not bound, and account
  already bound to the user. Its modal still echoes the reason back on rejection.
- `ISupportTicketPresetService` and its `Legacy*` adapter are deleted.

**Handlers.**

- The `createSupportTicketWithPreset` button gets the presets from the repository and asks with a
  string select menu. `IPromptService` gains a string select prompt that wraps
  `SelectMenuCreator.createStringSelectMenu`. The button then starts the chosen preset and deletes
  the leftover menu, as today.
- The `ticket-create-with-preset` modal creates the ticket through `ISupportTicketService.create`,
  which gains optional assignees and a preset ID.
- The six guide buttons become class handlers.
- An injected `ISupportTicketGuidePresenter` replaces `createSupportTicketGuideButton`. It builds
  the embed and the buttons of a guide page.

**Strings.** They move to i18next, and the guide, preset and processor `Localization` classes are
deleted. The live database holds only preset ID 1 (account rebind), because the recalc preset was
taken down (user, 2026-12-12). So the unused `RecalcTicketPresetProcessorLocalization` is
deleted, with no processor added.

**Deleted:**

- `SupportTicketPreset`
- `SupportTicketPresetCollectionManager` and its `AliceDBCollection` entry
- `BaseTicketPresetProcessor` and `ModalTicketPresetProcessor`
- `ProcessedSupportTicketPreset`, unless the new processors reuse it

**Fix:**

- **Rebinding an account that is already bound to you says "not bound to any Discord account".**
  The `cannotRebindToSameAccount` string exists for that case but is never used. The fix uses it.

### Step 3: the split

Changed with the user's approval on 2026-12-26, when this step was planned. The text below
includes the changes:

- Two fixes are added: archived threads, and threads left behind by a database failure.
- `createFakeSupportTicket` stays, because it returns a plain document that many tests use.
- The rule for reopening is an injected `ISupportTicketPolicy`, which the service and the
  presenter share.

**Service.** `SupportTicketService` replaces `LegacySupportTicketService`.

- It implements create, close, reopen, move, assign, unassign, edit and `canModify`, with the
  same rules and failure reasons as `SupportTicket`.
- `canModify` reads the bot owners from the injected config.
- It writes through intent-named `ISupportTicketRepository` methods: the next ticket ID per
  author, insert, set status, set details, add or remove an assignee, set location.
- It reaches Discord threads and messages through an injected `ISupportTicketThreadGateway`.
- It must be unit-testable with a fake repository and fake Discord objects, without a container
  scope.

**Presenter.** The real `ISupportTicketPresenter` takes over:

- the user and staff embeds
- the user control panel buttons
- the staff tracking message buttons

Their strings move to a `supportTicket` namespace. The presenter's `Legacy*` adapter is deleted.

**Deleted:**

- `SupportTicket`
- `SupportTicketCollectionManager` and its `AliceDBCollection` entry
- `LegacySupportTicketService` and its tests
- `SupportTicketLocalization`
- The test fakes that only served them

`DatabaseSupportTicket` stays as the document type.

**Fixes:**

- **Moving a ticket into a text channel half-fails.** A text channel's `threads.create` ignores
  the `message` option, so the new private thread is empty. The record still points at it, and
  the old thread is still locked. The update then cannot find the control panel, so the move
  reports "could not get ticket embed header". The author is also not added to the new private
  thread. The fix:
  - posts the control panel into the new thread
  - stores that message's ID
  - adds the author
  - Moving into a forum keeps working as it does today: a public thread whose starter message is
    the control panel.
  - Between steps 1 and 3, `/ticket move` into a text channel half-fails just like the Move
    button. The user accepted this, as long as step 3 fixes it.
- **Assign and unassign mutate the caller's ticket** (`assigneeIds` of the document they were
  given). The fix leaves the input untouched.
- **The "ticket moved" notice links to the old thread.** It is posted in the old thread and
  mentions that same thread. The fix mentions the new thread.
- **A ticket with a description over 1,024 characters breaks** (found while planning step 1,
  2026-12-19). The modals accept 1,500 characters, but an embed field holds 1,024, so building the
  user embed throws. Creating such a ticket fails after it is saved, which leaves a "Please
  wait..." thread. Editing and viewing fail as well. The fix splits the description over as many
  fields as it needs, the first under the "Description" name and the rest under an invisible
  name. Shorter descriptions look as they do today. How it is split is Claude's call.
- **A failure without a reason renders "undefined".** Database write failures come back without
  a reason. The fix gives them the reason "could not save the ticket", in the user's language
  where the operation has one. Builder's call, confirmed in the design review.

- **Changes to a ticket with an archived thread fail** (added 2026-12-26). Discord archives
  inactive threads by itself, and rejects locking them or editing their messages. Closing a
  ticket whose staff thread is archived closes it, but ends in the generic error. The fix
  unarchives a thread before changing it.
- **A database failure leaves a thread behind** when a ticket is created or moved (added
  2026-12-26). The fix deletes the new thread.

## Kept as is

- The assign and unassign buttons check no permission. They appear only on the staff tracking
  message.
- Assign and unassign do not pass the user's language, so their failure reasons and the
  re-rendered ticket messages are in English. The staff embed and tracking buttons are always
  English.
- The control panel warning "You may control your ticket from this message or slash commands."
  stays English-only. It moves into the `supportTicket` namespace.
- Preset autocomplete treats the typed text as a regular expression.
- The edit button and edit modal do not defer.

## Constraints

- Conventions from the phase 1 spec and the handover notes: constructor injection, responder and
  formatter for replies, i18n keys checked against `en`, and repositories returning plain
  documents.
- New folders and files are added to the `.oxlintrc.json` migrated override.
- Test-driven, and each test is seen failing first. Repositories get integration tests against
  `mongodb-memory-server`, and handlers and services get unit tests with fakes.
- The user commits. Claude hands over each reviewed task with a suggested commit message.
- One branch and one pull request per step.

## Left to the builder

- Method, type and namespace names, beyond those fixed above.
- Where the shared ticket lookup lives, within the constraint above.
- How preset processors are registered and looked up.
- Whether the service reaches Discord through the bot client directly or through a small gateway.
- Task order within each step.
