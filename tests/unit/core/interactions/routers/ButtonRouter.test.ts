import { ButtonInteractionHandler } from "@core/interactions/decorators";
import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { ButtonRouter } from "@core/interactions/routers/ButtonRouter";
import {
    createFakeHandlerContext,
    createEmptyBotInteractions,
    createFakeBot,
    createFakeButton,
    createFakeChatInput,
} from "@test/fakes";
import { describe, expect, it, vi } from "vitest";
import {
    addButton,
    createLegacyButton,
    createLegacyCommand,
} from "./handlerFactories";

const calls: string[] = [];

@ButtonInteractionHandler()
class PoolRefreshButton implements IButtonInteractionHandler {
    readonly meta = { cooldown: 4, replyEphemeral: true };

    async run() {
        calls.push("refresh.run");
    }
}

function createRouter() {
    const interactions = createEmptyBotInteractions();
    const bot = createFakeBot(interactions);
    const router = new ButtonRouter(bot);

    return { router, interactions, bot };
}

describe("ButtonRouter", () => {
    it("routes button presses only", () => {
        const { router } = createRouter();

        expect(router.canRoute(createFakeButton({ customId: "x" }))).toBe(true);
        expect(router.canRoute(createFakeChatInput({ commandName: "x" }))).toBe(
            false,
        );
        expect(
            router.resolve(createFakeChatInput({ commandName: "x" })),
        ).toBeUndefined();
    });

    it("resolves new buttons by the route of the custom id", async () => {
        const { router } = createRouter();

        calls.length = 0;
        addButton(router, "poolRefresh", new PoolRefreshButton());

        const interaction = createFakeButton({
            customId: "poolRefresh#page#2",
        });
        const target = router.resolve(interaction);

        expect(target).toMatchObject({
            kind: InteractionKind.Button,
            logName: "poolRefresh",
            cooldownSeconds: 4,
            replyEphemeral: true,
            instantDeferInDebug: true,
        });

        await target?.run(createFakeHandlerContext(interaction));

        expect(calls).toEqual(["refresh.run"]);
    });

    it("runs a new button with its interaction and the language", async () => {
        const { router } = createRouter();
        const run = vi.fn(async () => undefined);

        addButton(router, "poolRefresh", { meta: {}, run });

        const interaction = createFakeButton({ customId: "poolRefresh#1" });

        await router
            .resolve(interaction)
            ?.run(createFakeHandlerContext(interaction, "es"));

        expect(run).toHaveBeenCalledExactlyOnceWith({
            interaction,
            language: "es",
        });
    });

    it("returns nothing for a route no button is registered for", () => {
        const { router } = createRouter();

        expect(
            router.resolve(createFakeButton({ customId: "x#1" })),
        ).toBeUndefined();
    });

    it("throws when run with an interaction of another kind", async () => {
        const { router } = createRouter();

        addButton(router, "poolRefresh", new PoolRefreshButton());

        const target = router.resolve(
            createFakeButton({ customId: "poolRefresh" }),
        );

        await expect(
            target?.run(
                createFakeHandlerContext(
                    createFakeChatInput({ commandName: "pool" }),
                ),
            ),
        ).rejects.toThrow(TypeError);
    });

    describe("for legacy handlers", () => {
        it("stores a legacy module in the bot's collection and resolves it from its config", async () => {
            const { router, interactions, bot } = createRouter();
            const button = createLegacyButton({ cooldown: 6 });
            const interaction = createFakeButton({
                customId: "poolRefresh#1",
            });

            router.addLegacy({
                kind: InteractionKind.Button,
                name: "poolRefresh",
                module: button,
            });

            expect(interactions.button.get("poolRefresh")).toBe(button);

            const target = router.resolve(interaction);

            expect(target).toMatchObject({
                kind: InteractionKind.Button,
                logName: "poolRefresh",
                cooldownSeconds: 6,
            });

            await target?.run(createFakeHandlerContext(interaction));

            expect(button.run).toHaveBeenCalledExactlyOnceWith(
                bot,
                interaction,
            );
        });

        it("treats a button without a config as having none", () => {
            const { router } = createRouter();

            router.addLegacy({
                kind: InteractionKind.Button,
                name: "poolRefresh",
                module: createLegacyButton(),
            });

            expect(
                router.resolve(createFakeButton({ customId: "poolRefresh" })),
            ).toMatchObject({
                cooldownSeconds: 0,
                replyEphemeral: false,
                instantDeferInDebug: true,
            });
        });
    });

    describe("validate", () => {
        it("accepts distinct handlers", () => {
            const { router } = createRouter();

            addButton(router, "poolRefresh", new PoolRefreshButton());

            expect(Array.from(router.validate())).toEqual([]);
        });

        it("rejects a name that both a legacy handler and a new one register", () => {
            const { router, interactions } = createRouter();

            interactions.button.set("poolRefresh", createLegacyButton());
            addButton(router, "poolRefresh", new PoolRefreshButton());

            expect(Array.from(router.validate())).toEqual([
                expect.stringMatching(/"poolRefresh".*legacy/),
            ]);
        });

        it("rejects a name that two buttons register", () => {
            const { router } = createRouter();

            addButton(router, "poolRefresh", new PoolRefreshButton());
            addButton(router, "poolRefresh", new PoolRefreshButton());

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("twice"),
            ]);
        });

        it("rejects a handler that lacks the members of its interface", () => {
            const { router } = createRouter();

            router.addHandler({
                kind: InteractionKind.Button,
                file: "buttons/General/x.js",
                name: "x",
                instance: { meta: {} },
            });

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("buttons/General/x.js"),
            ]);
        });
    });

    it("refuses entries of other kinds", () => {
        const { router } = createRouter();

        expect(() =>
            router.addLegacy({
                kind: InteractionKind.ChatInput,
                name: "pool",
                module: createLegacyCommand("pool"),
            }),
        ).toThrow(TypeError);
        expect(() =>
            router.addHandler({
                kind: InteractionKind.ModalSubmit,
                file: "x",
                name: "x",
                instance: {},
            }),
        ).toThrow(TypeError);
    });
});
