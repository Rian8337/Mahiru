import { InteractionRegistry } from "@core/interactions/InteractionRegistry";
import { AutocompleteRouter } from "@core/interactions/routers/AutocompleteRouter";
import { ButtonRouter } from "@core/interactions/routers/ButtonRouter";
import { ChatInputRouter } from "@core/interactions/routers/ChatInputRouter";
import { ContextMenuRouter } from "@core/interactions/routers/ContextMenuRouter";
import { ModalSubmitRouter } from "@core/interactions/routers/ModalSubmitRouter";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeBot } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("router registration", () => {
    it("resolves every router under the one multi-token", async () => {
        await using container = await createTestContainer({
            instances: { discordClient: createFakeBot() },
        });

        const routers = container.resolveAll(
            dependencyTokens.interactionRouter,
        );

        expect(routers).toHaveLength(5);
        expect(routers.map((router) => router.constructor)).toEqual(
            expect.arrayContaining([
                ChatInputRouter,
                ContextMenuRouter,
                ButtonRouter,
                ModalSubmitRouter,
                AutocompleteRouter,
            ]),
        );
    });

    it("resolves each router as a singleton", async () => {
        await using container = await createTestContainer({
            instances: { discordClient: createFakeBot() },
        });

        const first = container.resolveAll(dependencyTokens.interactionRouter);
        const second = container.resolveAll(dependencyTokens.interactionRouter);

        expect(second).toHaveLength(5);

        for (const router of first) {
            expect(second).toContain(router);
        }
    });

    it("builds the registry from the registered routers", async () => {
        await using container = await createTestContainer({
            instances: { discordClient: createFakeBot() },
        });

        const registry = container.resolve(
            dependencyTokens.interactionRegistry,
        );

        expect(registry).toBeInstanceOf(InteractionRegistry);
        expect(registry).toBe(
            container.resolve(dependencyTokens.interactionRegistry),
        );
        expect(registry.validate()).toEqual([]);
    });
});
