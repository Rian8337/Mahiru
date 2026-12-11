import { dependencyTokens } from "@dependencies/tokens";
import { CreateSupportTicketButton } from "@interactions/buttons/Support Ticket/createSupportTicket";
import {
    createFakeButton,
    createFakeHandlerContext,
    createFakeResponder,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("CreateSupportTicketButton", () => {
    async function createScope() {
        const responder = createFakeResponder();

        const container = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
            },
        });

        return Object.assign(container, { responder });
    }

    it("keeps the legacy meta", async () => {
        await using scope = await createScope();
        const button = scope.resolve(CreateSupportTicketButton);

        expect(button.meta).toEqual({
            cooldown: 300,
            instantDeferInDebug: false,
        });
    });

    it("shows the ticket-create modal with localized title and two inputs", async () => {
        await using scope = await createScope();
        const button = scope.resolve(CreateSupportTicketButton);
        const interaction = createFakeButton({
            customId: "createSupportTicket",
        });

        await button.run(createFakeHandlerContext(interaction));

        expect(scope.responder.showModal).toHaveBeenCalledTimes(1);

        const [shownTo, modal] = scope.responder.showModal.mock.calls[0];

        expect(shownTo).toBe(interaction);
        expect(modal.toJSON()).toEqual({
            custom_id: "ticket-create",
            title: "Create Ticket",
            components: [
                {
                    type: 1,
                    components: [
                        {
                            type: 4,
                            custom_id: "title",
                            required: true,
                            style: 1,
                            max_length: 100,
                            placeholder: "Enter the title of the ticket.",
                            label: "Title",
                        },
                    ],
                },
                {
                    type: 1,
                    components: [
                        {
                            type: 4,
                            custom_id: "description",
                            required: true,
                            style: 2,
                            max_length: 1500,
                            placeholder: "Enter the description of the ticket.",
                            label: "Description",
                        },
                    ],
                },
            ],
        });
    });
});
