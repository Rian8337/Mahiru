# Support ticket buttons and edit modal — design

Date: 2026-12-12
Status: Approved (2026-12-12)

Follows the phase 1 spec (`2026-12-05-di-foundation-design.md`) and its conventions.

## Intent

Migrate the next batch of handlers so they are testable without changing what users see. The support
ticket area already has two migrated handlers (the create button and its modal), and finishing it
prepares for the `/ticket` command tree.

## Goals

- Migrate seven handlers to the new model: the `assignSupportTicket`, `unassignSupportTicket`,
  `closeSupportTicket`, `reopenSupportTicket`, `moveSupportTicket` and `editSupportTicket` buttons,
  and the `ticket-edit` modal.
- Each handler has tests against a fake ticket service.
- Their strings move to i18next, and their `Localization` classes are deleted. They only have
  English strings today, so only `en` files are added.
- Fix two bugs (below).

## Non-goals

- `createSupportTicketWithPreset` and `ticket-create-with-preset`. The legacy preset processors send
  Discord messages themselves.
- The `/ticket` commands and their autocomplete.
- Testing or restructuring `SupportTicket` itself.

## Anti-goals

- Any other change to permissions, cooldowns, ephemeral replies, reply texts or check order.
- Two implementations of the ticket logic.

## Approaches

- **A. Wrap the legacy class behind the ticket service** (chosen). The seven handlers become
  testable, the ticket logic stays where it is, and the change stays medium-sized.
- **B. Split `SupportTicket` into a repository and a service now.** It would make close, reopen and
  move testable too, but it is much larger, and the nine `/ticket` subcommands would keep using the
  old class, giving two copies until they migrate. Do this split together with `/ticket`.

## Design

- **Ticket service.** `ISupportTicketService` gains a way to find a ticket by its thread channel and
  to assign, unassign, close, reopen, move and edit it. `LegacySupportTicketService` delegates each
  to `SupportTicket`. Handlers never import `DatabaseManager` or `SupportTicket` at runtime.
- **Prompt service.** `IPromptService` gains a channel picker that wraps
  `SelectMenuCreator.createChannelSelectMenu`.
- **Handlers.** Replies go through the responder and message formatter. `closeSupportTicket` and
  `moveSupportTicket` read the staff roles from the injected config.
- **Lint guard.** The new files are added to the `.oxlintrc.json` override.

## Bug fixes

**Edit button (user decision).** `editSupportTicket` loads only `title`, `description` and `status`, then calls `canModify`, which
reads `authorId`. The author is never loaded, so only bot owners pass and ticket authors are told
they lack permission. The migrated handler loads the whole ticket. A test covers it, and the commit
message calls out the change.

**Reopen failure (found while planning, confirmed by the user).** `reopenTicketFailed` has a
`%s` placeholder, but `reopenSupportTicket` passes no value. Formatting throws, so every failed
reopen, including a ticket closed more than a week ago, ends in the generic error reply. The migrated
handler passes the failure reason, as the other ticket buttons do.

**Edit modal permission (found in the final review, user asked for the recheck).** `ticket-edit`
edits whichever ticket its custom ID names and never checks who submitted it. Only the Edit button
and `/ticket edit` open it, and both check `canModify`, but the custom ID comes back from the client.
The migrated modal checks `canModify` again. Whether Discord would accept a forged submission is not
confirmed.

## Kept as is

- Assign and unassign do not pass the user's language to `SupportTicket`, so the failure reason is in
  English and the ticket messages are re-rendered in English.

## Constraints

- Conventions from the phase 1 spec and the phase 2 handover.
- Test-driven, and each test is seen failing first.
- The user commits. Claude hands over each reviewed task with a suggested commit message.

## Left to the builder

- Method and type names, translation namespaces, and task order.
