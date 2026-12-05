import { createFakeResponder } from "@test/fakes";
import { createFakeChatInput } from "@test/fakes";
import { describe, expect, it, vi } from "vitest";

describe("createFakeResponder", () => {
    const interaction = createFakeChatInput({ commandName: "ping" });

    it("makes every method a mock", () => {
        const responder = createFakeResponder();

        for (const method of [
            responder.deferReply,
            responder.deferUpdate,
            responder.reply,
            responder.update,
            responder.showModal,
        ]) {
            expect(vi.isMockFunction(method)).toBe(true);
        }
    });

    it("resolves the replies to a stub message", async () => {
        const responder = createFakeResponder();

        await expect(responder.reply(interaction, {})).resolves.toEqual({});
        await expect(
            responder.update(interaction as never, {}),
        ).resolves.toEqual({});
    });

    it("resolves the other methods to nothing", async () => {
        const responder = createFakeResponder();

        await expect(
            responder.deferReply(interaction),
        ).resolves.toBeUndefined();

        await expect(
            responder.deferUpdate(interaction as never),
        ).resolves.toBeUndefined();

        await expect(
            responder.showModal(interaction, {} as never),
        ).resolves.toBeUndefined();
    });

    it("records calls", async () => {
        const responder = createFakeResponder();

        await responder.reply(interaction, { content: "hello" }, true);

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            { content: "hello" },
            true,
        );
    });

    it("keeps its defaults after the mocks are reset", async () => {
        const responder = createFakeResponder();

        vi.resetAllMocks();

        await expect(responder.reply(interaction, {})).resolves.toEqual({});
    });

    it("allows the defaults to be overridden per call", async () => {
        const responder = createFakeResponder();

        responder.reply.mockRejectedValueOnce(new Error("failed"));

        await expect(responder.reply(interaction, {})).rejects.toThrow(
            "failed",
        );
        await expect(responder.reply(interaction, {})).resolves.toEqual({});
    });
});
