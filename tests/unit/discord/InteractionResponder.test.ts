import { InteractionResponder } from "@discord/InteractionResponder";
import { createFakeButton, createFakeChatInput } from "@test/fakes";
import {
    DiscordjsErrorCodes,
    MessageFlags,
    ModalBuilder,
    type ButtonInteraction,
    type ChatInputCommandInteraction,
} from "discord.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The fakes model `ephemeral` as a constant `null`, which discord.js sets for
// interactions of a channel that replies ephemerally.
function makeEphemeral(interaction: object) {
    Reflect.set(interaction, "ephemeral", true);
}

describe("InteractionResponder", () => {
    let responder: InteractionResponder;
    let chatInput: ChatInputCommandInteraction;
    let button: ButtonInteraction;

    beforeEach(() => {
        responder = new InteractionResponder();
        chatInput = createFakeChatInput({ commandName: "ping" });
        button = createFakeButton({ customId: "button" });
    });

    describe("reply", () => {
        it("reply uses editReply once deferred", async () => {
            chatInput.deferred = true;

            const message = await responder.reply(chatInput, {
                content: "hello",
            });

            expect(chatInput.reply).not.toHaveBeenCalled();
            expect(chatInput.editReply).toHaveBeenCalledExactlyOnceWith({
                content: "hello",
                components: [],
                flags: 0,
            });
            expect(message).toEqual({});
        });

        it("uses editReply once replied", async () => {
            chatInput.replied = true;

            await responder.reply(chatInput, { content: "hello" });

            expect(chatInput.reply).not.toHaveBeenCalled();
            expect(chatInput.editReply).toHaveBeenCalledOnce();
        });

        it("reply sets the Ephemeral flag when interaction.ephemeral", async () => {
            makeEphemeral(chatInput);

            await responder.reply(chatInput, { content: "hello" });

            expect(chatInput.reply).toHaveBeenCalledExactlyOnceWith({
                content: "hello",
                components: [],
                flags: MessageFlags.Ephemeral,
                withResponse: true,
            });
        });

        it("reply defaults components to []", async () => {
            const options = { content: "hello" };

            await responder.reply(chatInput, options);

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({ components: [] }),
            );
        });

        it("replies with the message from the callback resource", async () => {
            const message = await responder.reply(chatInput, {
                content: "hello",
            });

            expect(message).toEqual({});
            expect(chatInput.reply).toHaveBeenCalledExactlyOnceWith({
                content: "hello",
                components: [],
                flags: 0,
                withResponse: true,
            });
        });

        it("mutates the options of the caller to set components", async () => {
            const options: { content: string; components?: [] } = {
                content: "hello",
            };

            await responder.reply(chatInput, options);

            expect(options.components).toEqual([]);
        });

        it("mutates the options of the caller when editing a deferred reply", async () => {
            chatInput.deferred = true;

            const options: { content: string; components?: [] } = {
                content: "hello",
            };

            await responder.reply(chatInput, options);

            expect(options.components).toEqual([]);
        });

        it("keeps components that the caller provided", async () => {
            const components = [{ type: 1, components: [] }];

            await responder.reply(chatInput, { components });

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({ components }),
            );
        });

        it("sets content to undefined for a null content", async () => {
            await responder.reply(chatInput, { content: null });

            const [sent] = vi.mocked(chatInput.reply).mock.calls[0]!;

            expect(sent).toHaveProperty("content", undefined);
        });

        it("keeps a null content when editing", async () => {
            chatInput.deferred = true;

            await responder.reply(chatInput, { content: null });

            const [sent] = vi.mocked(chatInput.editReply).mock.calls[0]!;

            expect(sent).toHaveProperty("content", null);
        });

        it("ORs the caller flags into the reply flags", async () => {
            await responder.reply(chatInput, {
                flags: MessageFlags.SuppressEmbeds,
            });

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({
                    flags: MessageFlags.SuppressEmbeds,
                }),
            );
        });

        it("ORs the caller flags with Ephemeral", async () => {
            makeEphemeral(chatInput);

            await responder.reply(chatInput, {
                flags: MessageFlags.SuppressEmbeds,
            });

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({
                    flags: MessageFlags.SuppressEmbeds | MessageFlags.Ephemeral,
                }),
            );
        });

        it("adds IsComponentsV2 when replying fresh", async () => {
            await responder.reply(chatInput, {}, true);

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({
                    flags: MessageFlags.IsComponentsV2,
                }),
            );
        });

        it("adds Ephemeral and IsComponentsV2 when replying fresh to an ephemeral interaction", async () => {
            makeEphemeral(chatInput);

            await responder.reply(chatInput, {}, true);

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({
                    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
                }),
            );
        });

        it("adds IsComponentsV2 when editing", async () => {
            chatInput.deferred = true;

            await responder.reply(chatInput, {}, true);

            expect(chatInput.editReply).toHaveBeenCalledWith(
                expect.objectContaining({
                    flags: MessageFlags.IsComponentsV2,
                }),
            );
        });

        it("does not add Ephemeral when editing an ephemeral interaction", async () => {
            makeEphemeral(chatInput);
            chatInput.deferred = true;

            await responder.reply(chatInput, {});

            expect(chatInput.editReply).toHaveBeenCalledWith(
                expect.objectContaining({ flags: 0 }),
            );
        });

        it("has exact flag values", async () => {
            makeEphemeral(chatInput);

            await responder.reply(chatInput, {}, true);

            expect(chatInput.reply).toHaveBeenCalledWith(
                expect.objectContaining({ flags: 64 | 32768 }),
            );
        });

        it("rejects when the edit of a deferred reply rejects", async () => {
            chatInput.deferred = true;
            vi.mocked(chatInput.editReply).mockRejectedValueOnce(
                new Error("failed"),
            );

            await expect(responder.reply(chatInput, {})).rejects.toThrow(
                "failed",
            );
        });
    });

    describe("update", () => {
        it("update omits flags when editing", async () => {
            button.deferred = true;

            await responder.update(button, {
                content: "hello",
                flags: MessageFlags.SuppressEmbeds,
            });

            expect(button.editReply).toHaveBeenCalledExactlyOnceWith({
                content: "hello",
                components: [],
                flags: undefined,
            });
        });

        it("replies rather than updating when the interaction is fresh", async () => {
            await responder.update(button, { content: "hello" });

            expect(button.reply).toHaveBeenCalledExactlyOnceWith({
                content: "hello",
                components: [],
                flags: undefined,
                withResponse: true,
            });
            expect(button.editReply).not.toHaveBeenCalled();
        });

        it("sets only the Ephemeral flag when fresh and ephemeral", async () => {
            makeEphemeral(button);

            await responder.update(button, {
                content: "hello",
                flags: MessageFlags.SuppressEmbeds,
            });

            expect(button.reply).toHaveBeenCalledExactlyOnceWith({
                content: "hello",
                components: [],
                flags: MessageFlags.Ephemeral,
                withResponse: true,
            });
        });

        it("ignores the flags of the caller when fresh", async () => {
            await responder.update(button, {
                flags: MessageFlags.IsComponentsV2,
            });

            expect(button.reply).toHaveBeenCalledWith(
                expect.objectContaining({ flags: undefined }),
            );
        });

        it("sets content to undefined for a null content when fresh", async () => {
            await responder.update(button, { content: null });

            const [sent] = vi.mocked(button.reply).mock.calls[0]!;

            expect(sent).toHaveProperty("content", undefined);
        });

        it("keeps a null content when editing", async () => {
            button.replied = true;

            await responder.update(button, { content: null });

            const [sent] = vi.mocked(button.editReply).mock.calls[0]!;

            expect(sent).toHaveProperty("content", null);
        });

        it("returns the message from the callback resource", async () => {
            expect(await responder.update(button, {})).toEqual({});
        });

        it("mutates the options of the caller to set components", async () => {
            const fresh: { components?: [] } = {};

            await responder.update(button, fresh);

            expect(fresh.components).toEqual([]);

            const edited: { components?: [] } = {};

            await responder.update(button, edited);

            expect(edited.components).toEqual([]);
        });

        it("defaults components to [] when editing", async () => {
            button.deferred = true;

            await responder.update(button, {});

            expect(button.editReply).toHaveBeenCalledWith(
                expect.objectContaining({ components: [] }),
            );
        });
    });

    describe("deferReply", () => {
        it("defers a fresh interaction with undefined flags by default", async () => {
            await responder.deferReply(chatInput);

            expect(chatInput.deferReply).toHaveBeenCalledExactlyOnceWith({
                flags: undefined,
            });
        });

        it("deferReply is a no-op when already replied", async () => {
            chatInput.replied = true;

            await expect(responder.deferReply(chatInput)).resolves.toBe(
                undefined,
            );

            expect(chatInput.deferReply).not.toHaveBeenCalled();
        });

        it("is a no-op when already deferred", async () => {
            await responder.deferReply(chatInput);

            await expect(responder.deferReply(chatInput)).resolves.toBe(
                undefined,
            );

            expect(chatInput.deferReply).toHaveBeenCalledOnce();
        });

        it("returns what the interaction returns", async () => {
            await expect(responder.deferReply(chatInput)).resolves.toEqual({});
        });

        it("sets the Ephemeral flag when requested", async () => {
            await responder.deferReply(chatInput, true);

            expect(chatInput.deferReply).toHaveBeenCalledWith({
                flags: MessageFlags.Ephemeral,
            });
        });

        it("sets the Ephemeral flag when interaction.ephemeral", async () => {
            makeEphemeral(chatInput);

            await responder.deferReply(chatInput);

            expect(chatInput.deferReply).toHaveBeenCalledWith({
                flags: MessageFlags.Ephemeral,
            });
        });

        it("sets IsComponentsV2 alone when not ephemeral", async () => {
            await responder.deferReply(chatInput, false, true);

            expect(chatInput.deferReply).toHaveBeenCalledWith({
                flags: MessageFlags.IsComponentsV2,
            });
        });

        it("sets Ephemeral and IsComponentsV2 together", async () => {
            await responder.deferReply(chatInput, true, true);

            expect(chatInput.deferReply).toHaveBeenCalledWith({
                flags: 64 | 32768,
            });
        });
    });

    describe("deferUpdate", () => {
        it("defers a fresh interaction", async () => {
            await expect(responder.deferUpdate(button)).resolves.toEqual({});

            expect(button.deferUpdate).toHaveBeenCalledExactlyOnceWith();
        });

        it("is a no-op when already deferred", async () => {
            button.deferred = true;

            await expect(responder.deferUpdate(button)).resolves.toBe(
                undefined,
            );

            expect(button.deferUpdate).not.toHaveBeenCalled();
        });

        it("is a no-op when already replied", async () => {
            button.replied = true;

            await expect(responder.deferUpdate(button)).resolves.toBe(
                undefined,
            );

            expect(button.deferUpdate).not.toHaveBeenCalled();
        });
    });

    describe("showModal", () => {
        it("shows the modal and resolves to nothing", async () => {
            const modal = new ModalBuilder();

            await expect(responder.showModal(chatInput, modal)).resolves.toBe(
                undefined,
            );

            expect(chatInput.showModal).toHaveBeenCalledExactlyOnceWith(modal);
        });

        it("rejects when the interaction was already responded to", async () => {
            chatInput.replied = true;

            await expect(
                responder.showModal(chatInput, new ModalBuilder()),
            ).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionAlreadyReplied,
            });
        });
    });
});
