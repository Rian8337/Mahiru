import { dependencyTokens } from "@dependencies/tokens";
import { CreateSupportTicketWithPresetButton } from "@interactions/buttons/Support Ticket/createSupportTicketWithPreset";
import {
    createFakeButton,
    createFakeHandlerContext,
    createFakeStringSelectMenu,
    createFakeSupportTicketPreset,
    createFakeSupportTicketPresetRepository,
    createFakeTicketPresetProcessorRegistry,
    createFakeUser,
} from "@test/fakes";
import { ModalBuilder } from "discord.js";
import { describe, expect, it, vi } from "vitest";
import { createSupportTicketTestContainer } from "./createSupportTicketTestContainer";

describe("CreateSupportTicketWithPresetButton", () => {
    async function createHarness() {
        const harness = await createSupportTicketTestContainer();
        const presetRepository = createFakeSupportTicketPresetRepository();
        const registry = createFakeTicketPresetProcessorRegistry();

        harness.container.registerInstance(
            dependencyTokens.supportTicketPresetRepository,
            presetRepository,
        );
        harness.container.registerInstance(
            dependencyTokens.ticketPresetProcessorRegistry,
            registry,
        );

        return Object.assign(harness, { presetRepository, registry });
    }

    // The responder is a fake, so the deferral is marked here: a reply cannot
    // be deleted before there is one.
    function createPresetButton() {
        const interaction = createFakeButton({
            customId: "createSupportTicketWithPreset",
            user: createFakeUser({ id: "author" }),
        });

        interaction.deferred = true;

        return interaction;
    }

    function createSelection(value = "1") {
        return Object.assign(
            createFakeStringSelectMenu({ customId: "select" }),
            { values: [value] },
        );
    }

    it("keeps the legacy meta", async () => {
        await using harness = await createHarness();
        const button = harness.container.resolve(
            CreateSupportTicketWithPresetButton,
        );

        expect(button.meta).toEqual({ cooldown: 300, replyEphemeral: true });
    });

    it("offers each preset to the user for 60 seconds", async () => {
        await using harness = await createHarness();
        const button = harness.container.resolve(
            CreateSupportTicketWithPresetButton,
        );
        const interaction = createPresetButton();

        harness.presetRepository.listPresets.mockResolvedValue([
            createFakeSupportTicketPreset({ id: 1, name: "A" }),
            createFakeSupportTicketPreset({ id: 2, name: "B" }),
        ]);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(harness.responder.deferReply).toHaveBeenCalledBefore(
            harness.presetRepository.listPresets,
        );
        expect(harness.prompt.askForString).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatWarn(
                    "Please select a preset.",
                ),
            },
            [
                { value: "1", label: "A" },
                { value: "2", label: "B" },
            ],
            ["author"],
            60,
        );
    });

    it("rejects when there are no presets", async () => {
        await using harness = await createHarness();
        const button = harness.container.resolve(
            CreateSupportTicketWithPresetButton,
        );
        const interaction = createPresetButton();

        harness.presetRepository.listPresets.mockResolvedValue([]);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForString).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, there are no ticket presets as of now!",
                ),
            },
        );
    });

    it("leaves the prompt alone when nobody picks a preset", async () => {
        await using harness = await createHarness();
        const button = harness.container.resolve(
            CreateSupportTicketWithPresetButton,
        );
        const interaction = createPresetButton();

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.prompt.askForString).toHaveBeenCalledOnce();
        expect(harness.responder.showModal).not.toHaveBeenCalled();
        expect(interaction.deleteReply).not.toHaveBeenCalled();
    });

    it("rejects when the chosen preset no longer exists", async () => {
        await using harness = await createHarness();
        const button = harness.container.resolve(
            CreateSupportTicketWithPresetButton,
        );
        const interaction = createPresetButton();

        harness.prompt.askForString.mockResolvedValue(createSelection("7"));
        harness.presetRepository.findById.mockResolvedValue(null);

        await button.run(createFakeHandlerContext(interaction));

        expect(
            harness.presetRepository.findById,
        ).toHaveBeenCalledExactlyOnceWith(7);
        expect(harness.responder.showModal).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I could not find the preset!",
                ),
            },
        );
    });

    it("shows the preset's modal on the selection, then deletes the prompt", async () => {
        await using harness = await createHarness();
        const button = harness.container.resolve(
            CreateSupportTicketWithPresetButton,
        );
        const interaction = createPresetButton();
        const selection = createSelection();
        const preset = createFakeSupportTicketPreset();
        const processor = harness.registry.getProcessor(1);
        const modal = new ModalBuilder().setTitle("Preset modal");

        vi.mocked(processor.buildModal).mockReturnValue(modal);
        harness.registry.getProcessor.mockClear();
        harness.prompt.askForString.mockResolvedValue(selection);
        harness.presetRepository.findById.mockResolvedValue(preset);

        await button.run(createFakeHandlerContext(interaction));

        expect(harness.registry.getProcessor).toHaveBeenCalledExactlyOnceWith(
            1,
        );
        expect(processor.buildModal).toHaveBeenCalledExactlyOnceWith(
            preset,
            "en",
        );
        expect(harness.responder.showModal).toHaveBeenCalledExactlyOnceWith(
            selection,
            modal,
        );
        expect(interaction.deleteReply).toHaveBeenCalledOnce();
        expect(harness.responder.showModal).toHaveBeenCalledBefore(
            vi.mocked(interaction.deleteReply),
        );
    });
});
