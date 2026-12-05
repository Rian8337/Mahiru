import { dependencyTokens } from "@dependencies/tokens";
import { createFakeResponder } from "@test/fakes";
import { createFakeButton, createFakeChatInput } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { useContainer } from "@dependencies/container";
import { InteractionHelper } from "@utils/helpers/InteractionHelper";
import { container } from "tsyringe";
import { afterEach, describe, expect, it } from "vitest";

describe("InteractionHelper", () => {
    afterEach(() => {
        useContainer(container);
    });

    it("delegates to the responder of the current container", async () => {
        const responder = createFakeResponder();
        const chatInput = createFakeChatInput({ commandName: "ping" });
        const button = createFakeButton({ customId: "button" });
        const options = { content: "hello" };

        await using testContainer = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
            },
        });

        useContainer(testContainer);

        await InteractionHelper.deferReply(chatInput, true, true);
        await InteractionHelper.deferUpdate(button);
        await InteractionHelper.reply(chatInput, options, true);
        await InteractionHelper.update(button, options);

        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            chatInput,
            true,
            true,
        );
        expect(responder.deferUpdate).toHaveBeenCalledExactlyOnceWith(button);
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
            chatInput,
            options,
            true,
        );
        expect(responder.update).toHaveBeenCalledExactlyOnceWith(
            button,
            options,
        );
    });

    it("resolves the responder on every call", async () => {
        const first = createFakeResponder();
        const second = createFakeResponder();
        const chatInput = createFakeChatInput({ commandName: "ping" });

        await using firstContainer = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    first,
                );
            },
        });

        await using secondContainer = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    second,
                );
            },
        });

        useContainer(firstContainer);
        await InteractionHelper.reply(chatInput, {});

        useContainer(secondContainer);
        await InteractionHelper.reply(chatInput, {});

        expect(first.reply).toHaveBeenCalledOnce();
        expect(second.reply).toHaveBeenCalledOnce();
    });
});
