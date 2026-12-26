import { dependencyTokens } from "@dependencies/tokens";
import { TicketCreateWithPresetModal } from "@interactions/modals/Support Ticket/ticket-create-with-preset";
import {
    createFakeFailureResult,
    createFakeHandlerContext,
    createFakeModal,
    createFakeResponder,
    createFakeSupportTicketService,
    createFakeTicketPresetProcessor,
    createFakeTicketPresetProcessorRegistry,
    createFakeUser,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("TicketCreateWithPresetModal", () => {
    // Without a fake registry, the real one and its processors are used.
    async function createHarness({ fakeRegistry = true } = {}) {
        const responder = createFakeResponder();
        const service = createFakeSupportTicketService();
        const registry = createFakeTicketPresetProcessorRegistry();
        const processor = createFakeTicketPresetProcessor();

        registry.getProcessor.mockReturnValue(processor);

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

                if (fakeRegistry) {
                    child.registerInstance(
                        dependencyTokens.ticketPresetProcessorRegistry,
                        registry,
                    );
                }
            },
        });

        return {
            container,
            responder,
            service,
            registry,
            processor,
            formatter: container.resolve(dependencyTokens.messageFormatter),
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    function createPresetModal(customId = "ticket-create-with-preset#1") {
        return createFakeModal({
            customId,
            user: createFakeUser({ id: "u1" }),
            fields: {},
        });
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateWithPresetModal);

        expect(modal.meta).toEqual({ replyEphemeral: true });
    });

    it("defers, then gives the submission to the preset's processor", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateWithPresetModal);
        const interaction = createPresetModal();

        await modal.run(createFakeHandlerContext(interaction, "kr"));

        expect(harness.responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.processor.processSubmission,
        );
        expect(harness.registry.getProcessor).toHaveBeenCalledExactlyOnceWith(
            1,
        );
        expect(
            harness.processor.processSubmission,
        ).toHaveBeenCalledExactlyOnceWith({
            userId: "u1",
            language: "kr",
            fields: interaction.fields,
        });
    });

    it("replies with a rejection and creates nothing", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateWithPresetModal);
        const interaction = createPresetModal();

        harness.processor.processSubmission.mockResolvedValue({
            rejection: "No, because 100%s.",
        });

        await modal.run(createFakeHandlerContext(interaction));

        expect(harness.service.create).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "%s",
                    "No, because 100%s.",
                ),
            },
        );
    });

    it("creates the prepared ticket for the preset", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateWithPresetModal);
        const interaction = createPresetModal();

        harness.processor.processSubmission.mockResolvedValue({
            ticket: {
                title: "Rebind",
                description: "Please",
                assigneeIds: ["staff"],
            },
        });

        await modal.run(createFakeHandlerContext(interaction, "en"));

        expect(harness.service.create).toHaveBeenCalledExactlyOnceWith(
            "u1",
            "Rebind",
            "Please",
            "en",
            { assigneeIds: ["staff"], presetId: 1 },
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

    it("replies with the prepared title and description when creating fails", async () => {
        await using harness = await createHarness();
        const modal = harness.container.resolve(TicketCreateWithPresetModal);
        const interaction = createPresetModal();

        harness.service.create.mockResolvedValue(
            createFakeFailureResult("no channel"),
        );

        await modal.run(createFakeHandlerContext(interaction));

        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not make your ticket. For copying convenience, here were your title and description:\n\n**Title**: %s\n\n**Description**: %s",
                    "Prepared title",
                    "Prepared description",
                ),
            },
        );
    });

    it.each([
        ["an unknown preset ID", "ticket-create-with-preset#99"],
        ["no preset ID", "ticket-create-with-preset"],
    ])("throws for %s and creates nothing", async (_, customId) => {
        await using harness = await createHarness({ fakeRegistry: false });
        const modal = harness.container.resolve(TicketCreateWithPresetModal);

        await expect(
            modal.run(createFakeHandlerContext(createPresetModal(customId))),
        ).rejects.toThrow(
            "Unable to determine a processor for this ticket preset.",
        );
        expect(harness.service.create).not.toHaveBeenCalled();
    });
});
