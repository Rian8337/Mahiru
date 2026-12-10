import { dependencyTokens } from "@dependencies/tokens";
import { TicketCreateModal } from "@interactions/modals/Support Ticket/ticket-create";
import {
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeModal,
    createFakeResponder,
    createFakeSupportTicketService,
    createFakeUser,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("TicketCreateModal", () => {
    // Tests resolve the handler from `harness.container` after binding the
    // harness with `await using`, so that a failed resolve still disposes the
    // container.
    async function createHarness() {
        const responder = createFakeResponder();
        const service = createFakeSupportTicketService();

        const container = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
                child.registerInstance(
                    dependencyTokens.supportTicketService,
                    service,
                );
            },
        });

        return {
            container,
            responder,
            service,
            formatter: container.resolve(dependencyTokens.messageFormatter),
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    function createTicketModal() {
        return createFakeModal({
            customId: "ticket-create",
            user: createFakeUser({ id: "u1" }),
            fields: { title: "Broken", description: "It does not work" },
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateModal);

        expect(modal.meta).toEqual({ replyEphemeral: true });
    });

    it("replies success when the service succeeds", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateModal);
        const interaction = createTicketModal();

        await modal.run(createFakeHandlerContext(interaction, "en"));

        expect(harness.service.create).toHaveBeenCalledExactlyOnceWith(
            "u1",
            "Broken",
            "It does not work",
            "en",
        );
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatAccept(
                    "Successfully created your ticket.",
                ),
            },
        );
    });

    it("replies failure with the title and description", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateModal);
        const interaction = createTicketModal();

        harness.service.create.mockResolvedValue(
            createFakeFailureResult("no channel"),
        );

        await modal.run(createFakeHandlerContext(interaction, "en"));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not make your ticket. For copying convenience, here were your title and description:\n\n**Title**: %s\n\n**Description**: %s",
                    "Broken",
                    "It does not work",
                ),
            },
        );
    });

    it("defers before calling the service", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateModal);
        const interaction = createTicketModal();

        await modal.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.service.create,
        );
    });
});
