import type { IInteractionDispatcher } from "@core/interactions/IInteractionDispatcher";
import { useContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { run } from "@events/interactionCreate/interactionCreate";
import { createFakeBot, createFakeChatInput } from "@test/fakes";
import { container } from "tsyringe";
import { afterEach, describe, expect, it, vi, type Mocked } from "vitest";

function createFakeDispatcher(): Mocked<IInteractionDispatcher> {
    return { dispatch: vi.fn(async () => undefined) };
}

afterEach(() => {
    useContainer(container);
});

describe("the interactionCreate event", () => {
    it("hands the interaction to the dispatcher", async () => {
        const dispatcher = createFakeDispatcher();
        const interaction = createFakeChatInput({ commandName: "ping" });
        const child = container.createChildContainer();

        child.registerInstance(
            dependencyTokens.interactionDispatcher,
            dispatcher,
        );
        useContainer(child);

        await run(createFakeBot(), interaction);

        expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
        expect(dispatcher.dispatch).toHaveBeenCalledWith(interaction);
    });

    // Handlers such as collector flows run for minutes, and the next
    // interaction must not wait for them.
    it("does not wait for the dispatcher to finish", async () => {
        const dispatcher = createFakeDispatcher();
        const child = container.createChildContainer();

        dispatcher.dispatch.mockReturnValue(new Promise(() => undefined));
        child.registerInstance(
            dependencyTokens.interactionDispatcher,
            dispatcher,
        );
        useContainer(child);

        await expect(
            run(createFakeBot(), createFakeChatInput({ commandName: "ping" })),
        ).resolves.toBeUndefined();

        expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    });
});
