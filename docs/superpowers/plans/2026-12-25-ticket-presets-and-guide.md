# Ticket Presets and Guide (ticket domain, step 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the preset button, the preset modal and the six guide buttons to the DI handler model, and replace the preset processor classes with injectable ones.

**Architecture:** The account rebind checks become a service that takes plain values and returns a ticket or a reason. A preset processor in `src/discord/` builds the modal and turns that reason into text. A registry finds the processor of a preset. The guide buttons share an injected presenter.

**Tech Stack:** TypeScript, tsyringe, discord.js 14, MongoDB, i18next, Vitest, `mongodb-memory-server`.

**Spec:** `docs/superpowers/specs/2026-12-12-ticket-domain-design.md` (Step 2 only)

## Global Constraints

- **Never `git commit`** or touch the git index. Each task ends with a hand-over and a suggested commit message; the user commits.
- Work on branch `refactor/di-ticket-presets`, created from `master`.
- `src/services/` holds business logic; `src/discord/` turns results into what users see. Feature files go in the feature's subfolder.
- What handlers share is injected behind an interface, never a plain function. Pass plain values, not whole interactions.
- Every constructor parameter has an explicit `@inject(token)`. Public methods are on interfaces. Function and method names are verb phrases. Optional inputs use `Nullish<T>`. Members of new enums are PascalCase.
- JSDoc is for consumers only; maintainer notes go in `//` comments.
- Test files contain no casts; casts live only in `tests/fakes/`.
- See each new test fail before implementing.
- New classes are exported from their folder's `index.ts`, which is what registers them.
- Strings go to `src/locales/en/` only, copied verbatim from the `ENTranslation` classes unless a task says otherwise. New namespaces are added to `src/locales/resources.ts`.
- Migrated handler files are added to the migrated override in `.oxlintrc.json`.
- Meta, check order and reply texts match the legacy handler, apart from the fix in the spec.
- Verification for every task: `pnpm type-check`, `pnpm lint` and `pnpm test` all pass (baseline: 1,044 tests), then `pnpm format`. Type-check and lint can run at the same time.

## Differences from the spec

Approved by the user on 2026-12-25, and recorded in the spec:

- **The guide buttons share an injected `ISupportTicketGuidePresenter`.** The spec kept `createSupportTicketGuideButton` as a pure function. That predates the rule that shared logic is always injected.
- **`ISupportTicketPresetService` is removed instead of made real.** It took a whole interaction only to pick a processor and show its modal. `ITicketPresetProcessorRegistry` picks the processor, and the handlers show the modal.
- **The account rebind processor is split** into a service with the checks and a processor with the modal and texts, following the `services/` and `discord/` rule.

## Review Focus

- The account is already bound to the user who asks: the "already bound to your Discord account" text, not "not bound" (Tasks 1 and 2).
- The staff role is missing or cannot be fetched: the ticket is still created, without assignees (Task 1).
- Every rejection echoes the user's reason, including one that contains `%s` (Task 2).
- Nobody picks a preset in time: no modal, and `deleteReply` is not called (Task 3).
- A modal submission with an unknown or missing preset ID: it throws, and no ticket is created (Task 3).

---

### Task 1: Account rebind service

**Files:**
- Create: `src/repositories/IUserBindRepository.ts`, `src/repositories/UserBindRepository.ts`
- Create: `src/services/droid/IDroidAccountLookupService.ts`, `src/services/droid/LegacyDroidAccountLookupService.ts`
- Create: `src/services/tickets/IAccountRebindService.ts`, `src/services/tickets/AccountRebindService.ts`
- Modify: `src/discord/IDiscordGateway.ts`, `src/discord/DiscordGateway.ts`, `src/dependencies/tokens.ts`, the `index.ts` of `src/repositories` and `src/services`
- Create fakes: `fakeUserBindRepository.ts`, `fakeDroidAccountLookupService.ts`; modify `fakeDiscordGateway.ts`, `fakeRole.ts` (a `members` option), `index.ts`
- Test: `tests/integration/repositories/UserBindRepository.int.test.ts`, `tests/unit/services/droid/LegacyDroidAccountLookupService.test.ts`, `tests/unit/services/tickets/AccountRebindService.test.ts`, `tests/unit/discord/DiscordGateway.test.ts`

**Interfaces (produced):**

```ts
interface IUserBindRepository {
    findDiscordIdByUid(uid: number): Promise<Snowflake | null>;
}

interface DroidAccount { readonly id: number; readonly email: string }
interface IDroidAccountLookupService {
    findByUsername(username: string): Promise<DroidAccount | null>;
}

// IDiscordGateway gains
getRoleMemberIds(guildId: Snowflake, roleId: Snowflake): Promise<Snowflake[]>;

enum AccountRebindRejection { PlayerNotFound, IncorrectEmail, AccountNotBound, AlreadyBoundToUser }
interface AccountRebindRequest {
    readonly userId: Snowflake;
    readonly username: string;
    readonly email: string;
    readonly reason: string;
}
interface PreparedTicket {
    readonly title: string;
    readonly description: string;
    readonly assigneeIds: Snowflake[];
}
type AccountRebindResult =
    | { readonly ticket: PreparedTicket }
    | { readonly rejection: AccountRebindRejection };
interface IAccountRebindService {
    prepareTicket(request: AccountRebindRequest): Promise<AccountRebindResult>;
}
```

Tokens: `userBindRepository`, `droidAccountLookupService`, `accountRebindService`.

- [ ] **Step 1: Write the failing tests**
  - Repository (`userbind` in Elaina DB): returns the `discordid` of the document with that `uid`; `null` when there is none.
  - Lookup: returns the row's `id` and `email`; `null` for no player; `null` when `DroidHelper.getPlayer` gives a `Player`, which is what debug mode does.
  - Gateway: returns the IDs of the role's members; `[]` when `roles.fetch` resolves to `null`; `[]` when it rejects. A failing `guilds.fetch` still rejects, as today.
  - Service, with user `"user"` and account `{ id: 51076, email: "a@b.c" }`:

```ts
it.each([
    ["the player does not exist", null, "user-2", AccountRebindRejection.PlayerNotFound],
    ["the email is wrong", { id: 51076, email: "other" }, "user-2", AccountRebindRejection.IncorrectEmail],
    ["the account is not bound", account, null, AccountRebindRejection.AccountNotBound],
    ["the account is bound to the user", account, "user", AccountRebindRejection.AlreadyBoundToUser],
])("rejects when %s", async (_, found, boundTo, rejection) => {
    accounts.findByUsername.mockResolvedValue(found);
    binds.findDiscordIdByUid.mockResolvedValue(boundTo);

    expect(await service.prepareTicket(request)).toEqual({ rejection });
});

it("prepares a ticket assigned to the members of the staff role", async () => {
    // Bound to "user-2"; the role has the members "staff-1" and "staff-2".
    expect(await service.prepareTicket(request)).toEqual({
        ticket: {
            title: "osu!droid Account Rebind (51076)",
            description:
                "I would like to request an osu!droid account rebind with uid 51076 with the following reason:\n\nNew Discord account",
            assigneeIds: ["staff-1", "staff-2"],
        },
    });
    expect(gateway.getRoleMemberIds).toHaveBeenCalledExactlyOnceWith(
        Constants.mainServer,
        testConfig.verifyPerm[2],
    );
});
```

- [ ] **Step 2: Run them and see them fail** — `pnpm test UserBindRepository LegacyDroidAccountLookupService AccountRebindService DiscordGateway`. Expected: FAIL, modules or methods not found.
- [ ] **Step 3: Implement.** The lookup adapter calls `DroidHelper.getPlayer(username, ["id", "email"])`. The checks run in the order of the table above. The staff role is `config.verifyPerm[2]`.
- [ ] **Step 4: Run the full verification.** Expected: all pass.
- [ ] **Step 5: Hand over.** Suggested message: "Add an account rebind service"

### Task 2: Preset processor and registry

**Files:**
- Create in `src/discord/tickets/presets/`: `ITicketPresetProcessor.ts`, `AccountRebindPresetProcessor.ts`, `ITicketPresetProcessorRegistry.ts`, `TicketPresetProcessorRegistry.ts`
- Create: `src/locales/en/accountRebindPreset.json`
- Modify: `src/discord/index.ts`, `src/dependencies/tokens.ts`, `src/locales/resources.ts`
- Modify: `src/services/tickets/ISupportTicketService.ts`, `LegacySupportTicketService.ts` and its unit test
- Create fakes: `fakeAccountRebindService.ts`, `fakeTicketPresetProcessor.ts`, `fakeTicketPresetProcessorRegistry.ts`
- Test: `tests/unit/discord/tickets/presets/AccountRebindPresetProcessor.test.ts`, `TicketPresetProcessorRegistry.test.ts`

**Interfaces:**
- Consumes: `IAccountRebindService`, `AccountRebindRejection`, `PreparedTicket` from Task 1.
- Produces:

```ts
interface TicketPresetSubmission {
    readonly userId: Snowflake;
    readonly language: Language;
    readonly fields: Pick<ModalSubmitFields, "getTextInputValue">;
}
// `rejection` is the text to show the user, without the reject prefix.
type TicketPresetResult =
    | { readonly ticket: PreparedTicket }
    | { readonly rejection: string };

interface ITicketPresetProcessor {
    readonly presetId: number;
    buildModal(preset: DatabaseSupportTicketPreset, language: Language): ModalBuilder;
    processSubmission(submission: TicketPresetSubmission): Promise<TicketPresetResult>;
}

interface ITicketPresetProcessorRegistry {
    // Throws "Unable to determine a processor for this ticket preset." if there is none.
    getProcessor(presetId: number): ITicketPresetProcessor;
}

// ISupportTicketService.create gains a last parameter
create(authorId, title, description, language, options?: {
    readonly assigneeIds?: Snowflake[];
    readonly presetId?: number;
}): Promise<OperationResult>;
```

Tokens: `ticketPresetProcessor` (one token for every processor, resolved with `@injectAll` like `interactionRouter`) and `ticketPresetProcessorRegistry`.

- [ ] **Step 1: Write the failing tests**
  - `buildModal`: custom ID `ticket-create-with-preset#1`, the preset's title, and these required inputs in order: `username` (short, 2–20), `email` (short, max 100), `reason` (paragraph, max 1250), with the labels and placeholders of `AccountRebindTicketPresetProcessorENTranslation`.
  - `processSubmission` passes the user ID and the three field values to the service, and returns its ticket.
  - Each of the four rejections gives its own text with the reason filled in. `AlreadyBoundToUser` gives `cannotRebindToSameAccount`, which is the spec's fix.
  - A reason of `100%s` comes back unchanged in the text.
  - Registry: finds a processor by `presetId`; throws the error above for an unknown ID and for `NaN`.
  - `LegacySupportTicketService.create` passes `assigneeIds` and `presetId` to `SupportTicket.create`, and `undefined` for both without options.
- [ ] **Step 2: Run them and see them fail** — `pnpm test presets LegacySupportTicketService`. Expected: FAIL.
- [ ] **Step 3: Implement.** The four rejection strings use the placeholder `{{reason}}` instead of `%s`, filled in by the translator.
- [ ] **Step 4: Run the full verification.** Expected: all pass.
- [ ] **Step 5: Hand over.** Suggested message: "Add an injectable account rebind preset processor"

### Task 3: Preset handlers, and deleting the old preset classes

**Files:**
- Modify: `src/discord/IPromptService.ts`, `LegacyPromptService.ts`, `tests/fakes/fakePromptService.ts`, `tests/unit/discord/LegacyPromptService.test.ts`
- Rewrite: `src/interactions/buttons/Support Ticket/createSupportTicketWithPreset.ts`, `src/interactions/modals/Support Ticket/ticket-create-with-preset.ts`
- Modify: `src/interactions/commands/General/ticket/subcommands/ticket-create.ts`, its test, `createTicketTestContainer.ts`
- Create: `src/locales/en/createSupportTicketWithPreset.json` (only the three strings that are used: `noTicketPresetsExist`, `selectPresetPrompt`, `presetNotFound`)
- Modify: `.oxlintrc.json` (replace the nine `Support Ticket` file entries with `src/interactions/buttons/Support Ticket/**` and `src/interactions/modals/Support Ticket/**`), `src/database/AliceDBCollection.ts`, `src/dependencies/tokens.ts`, `src/services/index.ts`, `src/locales/resources.ts`
- Test: `createSupportTicketWithPreset.test.ts` and `ticket-create-with-preset.test.ts`, next to the tests of their neighbours
- Delete:
  - `src/services/tickets/ISupportTicketPresetService.ts`, `LegacySupportTicketPresetService.ts`, their test, fake and token
  - `src/utils/ticket/presets/` (all three files)
  - `src/structures/utils/ProcessedSupportTicketPreset.ts`
  - `src/database/utils/aliceDb/SupportTicketPreset.ts`, `src/database/managers/aliceDb/SupportTicketPresetCollectionManager.ts`
  - the localization folders of the button, the modal, `AccountRebindTicketPresetProcessor` and `RecalcTicketPresetProcessor`

**Interfaces:**
- Consumes: the registry, processor and `create` options from Task 2.
- Produces:

```ts
// IPromptService gains
askForString(
    interaction: RepliableInteraction,
    options: InteractionReplyOptions,
    choices: SelectMenuComponentOptionData[],
    allowedUserIds: Snowflake[],
    durationSeconds: number,
): Promise<StringSelectMenuInteraction | null>;
```

- [ ] **Step 1: Write the failing tests**
  - `askForString` passes its arguments to `SelectMenuCreator.createStringSelectMenu` and returns the selection.
  - Button (class `CreateSupportTicketWithPresetButton`, meta `cooldown: 300, replyEphemeral: true`):
    - defers, then offers each preset as `{ value: id, label: name }` to the user for 60 seconds
    - no presets: rejects with `noTicketPresetsExist`, and does not ask
    - no answer: shows no modal and does not call `deleteReply`
    - the chosen preset no longer exists: rejects with `presetNotFound` on the button's interaction
    - otherwise: shows the processor's modal on the **select menu's** interaction, then calls `deleteReply` on the **button's** interaction, in that order
  - Modal (class `TicketCreateWithPresetModal`, meta `replyEphemeral: true`):
    - defers, then gives the submission to the processor of the ID after `#`
    - a rejection: replies with it and creates nothing
    - a ticket: calls `create(userId, title, description, language, { assigneeIds, presetId })`, then replies `ticketCreate:createTicketSuccess`
    - a failed creation: replies `ticketCreate:createTicketFailed` with the prepared title and description
    - an unknown ID: rejects, and creates nothing
  - `/ticket create preset:` shows the processor's modal through the responder.
- [ ] **Step 2: Run them and see them fail** — `pnpm test LegacyPromptService Preset ticket-create`. Expected: FAIL.
- [ ] **Step 3: Implement the handlers.** The modal reuses the `ticketCreate` namespace, whose two strings are identical to the legacy ones. Its `presetNotFound` string was never used and is dropped.
- [ ] **Step 4: Delete the files above**, then check for leftovers: `git grep -nE "SupportTicketPresetCollectionManager|TicketPresetProcessorLocalization|ProcessedSupportTicketPreset|supportTicketPresetService|BaseTicketPreset|ModalTicketPreset" -- src tests`. Expected: no output.
- [ ] **Step 5: Run the full verification.** Expected: all pass, including `realTree.int.test.ts`.
- [ ] **Step 6: Hand over.** Suggested message: "Migrate the ticket preset button and modal", with the body "Fixes the message shown when rebinding an account that is already bound to you."

### Task 4: Support ticket guide

**Files:**
- Create: `src/discord/tickets/ISupportTicketGuidePresenter.ts`, `src/discord/tickets/SupportTicketGuidePresenter.ts`
- Create: `src/locales/en/supportTicketGuide.json`
- Rewrite: the six files in `src/interactions/buttons/Support Ticket Guide/`
- Modify: `src/discord/index.ts`, `src/dependencies/tokens.ts`, `src/locales/resources.ts`, `.oxlintrc.json` (add `src/interactions/buttons/Support Ticket Guide/**`)
- Create: `tests/fakes/fakeSupportTicketGuidePresenter.ts`
- Test: `tests/unit/discord/tickets/SupportTicketGuidePresenter.test.ts`, `tests/unit/interactions/buttons/Support Ticket Guide/supportTicketGuide.test.ts`
- Delete: `src/utils/creators/SupportTicketGuideButtonCreator.ts`, `src/localization/interactions/buttons/Support Ticket Guide/`, `src/localization/utils/ticket/`

**Interfaces (produced):**

```ts
interface TicketGuidePageOptions {
    readonly customId: string; // of the pressed button
    readonly title: string;
    readonly description: string;
    readonly author: User;
    readonly color: number;
    readonly language: Language;
}
interface ISupportTicketGuidePresenter {
    buildPage(options: TicketGuidePageOptions): {
        embeds: EmbedBuilder[];
        components: ActionRowBuilder<ButtonBuilder>[];
    };
}
```

Token: `supportTicketGuidePresenter`.

- [ ] **Step 1: Write the failing tests**
  - Presenter: one row of five buttons with today's IDs, styles, emojis and labels, in order. Only the current page's button is disabled, and `initialSupportTicketGuide` disables Home.
  - Handlers, as one table over the six buttons: the title and full description equal the legacy English text. `initialSupportTicketGuide` calls `responder.reply`; the other five call `responder.update`. Outside a cached guild, nothing is sent.
  - The DOs and DON'Ts page mentions `config.botOwners[1]` and `config.botOwners[0]` where the legacy text does.
  - Meta: `replyEphemeral: true`, plus `instantDeferInDebug: false` on all but `initialSupportTicketGuide`.
- [ ] **Step 2: Run them and see them fail** — `pnpm test upportTicketGuide`. Expected: FAIL.
- [ ] **Step 3: Implement.** Strings:
  - One namespace, with a group per page and a `buttons` group. The unused `homeButton` strings of two pages are dropped.
  - Write the fixed mentions as literal text, for example `</ticket create:1204482021511135315>` and `<#1006369245577347082>`.
  - The two owners are the placeholders `{{firstOwner}}` (`botOwners[0]`) and `{{secondOwner}}` (`botOwners[1]`).
- [ ] **Step 4: Delete the files above**, then run `git grep -n "SupportTicketGuideButtonCreator\|SupportTicketGuide.*Localization" -- src tests`. Expected: no output.
- [ ] **Step 5: Run the full verification.** Expected: all pass.
- [ ] **Step 6: Hand over.** Suggested message: "Migrate the support ticket guide"

---

## After the tasks

- [x] Update the spec's step 2 with the three differences above.
- [ ] One review of the whole branch by a fresh reviewer, then fixes, each with a test seen failing first.
- [ ] Discord smoke test by the user:
  - the guide: open it and visit every page
  - the preset button: pick a preset, and let one prompt time out
  - `/ticket create` with the preset
  - submit the rebind form. On the debug bot this always ends in "couldn't find that account's profile", because debug mode reads the osu!droid API, which gives no email. The later checks and the ticket itself are covered by unit tests only.
- [ ] Known gap until step 3: a rebind ticket whose description passes 1,024 characters fails, like any long ticket. The form allows a reason of 1,250.
