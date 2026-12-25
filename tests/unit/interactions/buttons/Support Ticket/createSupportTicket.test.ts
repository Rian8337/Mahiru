import { CreateSupportTicketButton } from "@interactions/buttons/Support Ticket/createSupportTicket";
import { createFakeButton, createFakeHandlerContext } from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("CreateSupportTicketButton", () => {
    it("keeps the legacy meta", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CreateSupportTicketButton);

        expect(button.meta).toEqual({
            cooldown: 300,
            instantDeferInDebug: false,
        });
    });

    it("shows the ticket-create modal with localized text", async () => {
        await using harness = await createSupportTicketTestContainer();
        const button = harness.container.resolve(CreateSupportTicketButton);
        const interaction = createFakeButton({
            customId: "createSupportTicket",
        });

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.presenter.buildModal).toHaveBeenCalledExactlyOnceWith({
            customId: "ticket-create",
            modalTitle: "Create Ticket",
            titleLabel: "Title",
            titlePlaceholder: "Enter the title of the ticket.",
            descriptionLabel: "Description",
            descriptionPlaceholder: "Enter the description of the ticket.",
        });
        expect(harness.responder.showModal).toHaveBeenCalledExactlyOnceWith(
            interaction,
            harness.presenter.buildModal.mock.results[0].value,
        );
    });
});
