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
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { describe, expect, it } from "vitest";

describe("TicketCreateModal", () => {
    // The scope makes the test container the current one, because the legacy
    // `MessageCreator` reads the config through it. Tests resolve the handler
    // from `scope.container` after binding the scope with `await using`.
    async function createScope() {
        const responder = createFakeResponder();
        const service = createFakeSupportTicketService();

        const scope = await createHandlerScope({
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

        return Object.assign(scope, { responder, service });
    }

    function createTicketModal() {
        return createFakeModal({
            customId: "ticket-create",
            user: createFakeUser({ id: "u1" }),
            fields: { title: "Broken", description: "It does not work" },
        });
    }

    it("keeps the legacy meta", async () => {
        await using scope = await createScope();
        const modal = scope.container.resolve(TicketCreateModal);

        expect(modal.meta).toEqual({ replyEphemeral: true });
    });

    it("replies success when the service succeeds", async () => {
        await using scope = await createScope();
        const modal = scope.container.resolve(TicketCreateModal);
        const interaction = createTicketModal();

        await modal.run(createFakeHandlerContext(interaction, "en"));

        expect(scope.service.create).toHaveBeenCalledExactlyOnceWith(
            "u1",
            "Broken",
            "It does not work",
            "en",
        );
        expect(scope.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: MessageCreator.createAccept(
                    "Successfully created your ticket.",
                ),
            },
        );
    });

    it("replies failure with the title and description", async () => {
        await using scope = await createScope();
        const modal = scope.container.resolve(TicketCreateModal);
        const interaction = createTicketModal();

        scope.service.create.mockResolvedValue(
            createFakeFailureResult("no channel"),
        );

        await modal.run(createFakeHandlerContext(interaction, "en"));

        expect(scope.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: MessageCreator.createReject(
                    "I'm sorry, I could not make your ticket. For copying convenience, here were your title and description:\n\n**Title**: %s\n\n**Description**: %s",
                    "Broken",
                    "It does not work",
                ),
            },
        );
    });

    it("defers before calling the service", async () => {
        await using scope = await createScope();
        const modal = scope.container.resolve(TicketCreateModal);
        const interaction = createTicketModal();

        await modal.run(createFakeHandlerContext(interaction));

        expect(scope.responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(scope.responder.deferReply).toHaveBeenCalledBefore(
            scope.service.create,
        );
    });
});
