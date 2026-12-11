import { ModalSubmitInteractionHandler } from "@core/interactions/decorators";
import type { IModalSubmitInteractionHandler } from "@core/interactions/handlers";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { ModalSubmitRouter } from "@core/interactions/routers/ModalSubmitRouter";
import {
    createFakeHandlerContext,
    createEmptyBotInteractions,
    createFakeBot,
    createFakeModal,
    createFakeChatInput,
} from "@test/fakes";
import { describe, expect, it, vi } from "vitest";
import {
    addModalSubmit,
    createLegacyModal,
    createLegacyCommand,
} from "./handlerFactories";

const calls: string[] = [];

@ModalSubmitInteractionHandler()
class PoolForm implements IModalSubmitInteractionHandler {
    readonly meta = { replyEphemeral: true, instantDeferInDebug: false };

    async run() {
        calls.push("form.run");
    }
}

function createRouter() {
    const interactions = createEmptyBotInteractions();
    const bot = createFakeBot(interactions);
    const router = new ModalSubmitRouter(bot);

    return { router, interactions, bot };
}

describe("ModalSubmitRouter", () => {
    it("routes modal submissions only", () => {
        const { router } = createRouter();

        expect(
            router.canRoute(createFakeModal({ customId: "x", fields: {} })),
        ).toBe(true);
        expect(router.canRoute(createFakeChatInput({ commandName: "x" }))).toBe(
            false,
        );
        expect(
            router.resolve(createFakeChatInput({ commandName: "x" })),
        ).toBeUndefined();
    });

    it("resolves new modals by the route of the custom id", async () => {
        const { router } = createRouter();

        calls.length = 0;
        addModalSubmit(router, "poolForm", new PoolForm());

        const interaction = createFakeModal({
            customId: "poolForm#page#2",
            fields: {},
        });
        const target = router.resolve(interaction);

        expect(target).toMatchObject({
            kind: InteractionKind.ModalSubmit,
            logName: "poolForm",
            cooldownSeconds: 0,
            replyEphemeral: true,
            instantDeferInDebug: false,
        });

        await target?.run(createFakeHandlerContext(interaction));

        expect(calls).toEqual(["form.run"]);
    });

    it("runs a new modal with its interaction and the language", async () => {
        const { router } = createRouter();
        const run = vi.fn(async () => undefined);

        addModalSubmit(router, "poolForm", { meta: {}, run });

        const interaction = createFakeModal({
            customId: "poolForm#1",
            fields: {},
        });

        await router
            .resolve(interaction)
            ?.run(createFakeHandlerContext(interaction, "id"));

        expect(run).toHaveBeenCalledExactlyOnceWith({
            interaction,
            language: "id",
        });
    });

    it("returns nothing for a route no modal is registered for", () => {
        const { router } = createRouter();

        expect(
            router.resolve(createFakeModal({ customId: "x#1", fields: {} })),
        ).toBeUndefined();
    });

    it("throws when run with an interaction of another kind", async () => {
        const { router } = createRouter();

        addModalSubmit(router, "poolForm", new PoolForm());

        const target = router.resolve(
            createFakeModal({ customId: "poolForm", fields: {} }),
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
            const button = createLegacyModal({ replyEphemeral: true });
            const interaction = createFakeModal({
                customId: "poolForm#1",
                fields: {},
            });

            router.addLegacy({
                kind: InteractionKind.ModalSubmit,
                name: "poolForm",
                module: button,
            });

            expect(interactions.modalSubmit.get("poolForm")).toBe(button);

            const target = router.resolve(interaction);

            expect(target).toMatchObject({
                kind: InteractionKind.ModalSubmit,
                logName: "poolForm",
                replyEphemeral: true,
            });

            await target?.run(createFakeHandlerContext(interaction));

            expect(button.run).toHaveBeenCalledExactlyOnceWith(
                bot,
                interaction,
            );
        });

        it("treats a modal without a config as having none", () => {
            const { router } = createRouter();

            router.addLegacy({
                kind: InteractionKind.ModalSubmit,
                name: "poolForm",
                module: createLegacyModal(),
            });

            expect(
                router.resolve(
                    createFakeModal({ customId: "poolForm", fields: {} }),
                ),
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

            addModalSubmit(router, "poolForm", new PoolForm());

            expect(Array.from(router.validate())).toEqual([]);
        });

        it("rejects a name that both a legacy handler and a new one register", () => {
            const { router, interactions } = createRouter();

            interactions.modalSubmit.set("poolForm", createLegacyModal());
            addModalSubmit(router, "poolForm", new PoolForm());

            expect(Array.from(router.validate())).toEqual([
                expect.stringMatching(/"poolForm".*legacy/),
            ]);
        });

        it("rejects a name that two modals register", () => {
            const { router } = createRouter();

            addModalSubmit(router, "poolForm", new PoolForm());
            addModalSubmit(router, "poolForm", new PoolForm());

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("twice"),
            ]);
        });

        it("rejects a handler that lacks the members of its interface", () => {
            const { router } = createRouter();

            router.addHandler({
                kind: InteractionKind.ModalSubmit,
                file: "modals/General/x.js",
                name: "x",
                instance: { meta: {} },
            });

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("modals/General/x.js"),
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
                kind: InteractionKind.Button,
                file: "x",
                name: "x",
                instance: {},
            }),
        ).toThrow(TypeError);
    });
});
