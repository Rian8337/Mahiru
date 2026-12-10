import { InteractionKind } from "@core/interactions/InteractionKind";
import { ContextMenuRouter } from "@core/interactions/routers/ContextMenuRouter";
import {
    createFakeHandlerContext,
    createEmptyBotInteractions,
    createFakeBot,
    createFakeButton,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import {
    ApplicationCommandType,
    ApplicationIntegrationType,
    ContextMenuCommandBuilder,
    InteractionContextType,
} from "discord.js";
import { describe, expect, it, vi } from "vitest";
import {
    addMessageContextMenu,
    addUserContextMenu,
    createLegacyContextMenu,
    createMessageContextMenuHandler,
    createUserContextMenuHandler,
} from "./handlerFactories";

function createRouter() {
    const interactions = createEmptyBotInteractions();
    const bot = createFakeBot(interactions);
    const router = new ContextMenuRouter(bot);

    return { router, interactions, bot };
}

function createUserInteraction(commandName: string) {
    return createFakeUserContextMenu({
        commandName,
        targetUser: createFakeUser(),
    });
}

function createMessageInteraction(commandName: string) {
    return createFakeMessageContextMenu({
        commandName,
        targetMessage: createFakeMessage(),
    });
}

describe("ContextMenuRouter", () => {
    it("routes user and message context menu commands only", () => {
        const { router } = createRouter();

        expect(router.canRoute(createUserInteraction("x"))).toBe(true);
        expect(router.canRoute(createMessageInteraction("x"))).toBe(true);
        expect(router.canRoute(createFakeButton({ customId: "x" }))).toBe(
            false,
        );
        expect(
            router.resolve(createFakeButton({ customId: "x" })),
        ).toBeUndefined();
    });

    it("resolves new commands by builder name and type", () => {
        const { router } = createRouter();

        addUserContextMenu(router, {
            ...createUserContextMenuHandler("View Pool"),
            meta: { cooldown: 9 },
        });
        addMessageContextMenu(
            router,
            createMessageContextMenuHandler("Report Pool"),
        );

        expect(
            router.resolve(createUserInteraction("View Pool")),
        ).toMatchObject({
            kind: InteractionKind.UserContextMenu,
            logName: "View Pool",
            cooldownSeconds: 9,
        });
        expect(
            router.resolve(createMessageInteraction("Report Pool")),
        ).toMatchObject({ kind: InteractionKind.MessageContextMenu });
    });

    it("does not resolve a context menu of the other type", () => {
        const { router } = createRouter();

        addUserContextMenu(router, createUserContextMenuHandler("View Pool"));

        expect(
            router.resolve(createMessageInteraction("View Pool")),
        ).toBeUndefined();
    });

    it("runs a new command with the interaction and rejects the wrong kind", async () => {
        const { router } = createRouter();
        const seen: string[] = [];

        addUserContextMenu(router, {
            ...createUserContextMenuHandler("View Pool"),
            run: async ({ interaction, language }) => {
                seen.push(`${interaction.commandName} in ${language}`);
            },
        });

        const interaction = createUserInteraction("View Pool");
        const target = router.resolve(interaction);

        await target?.run(createFakeHandlerContext(interaction, "id"));

        expect(seen).toEqual(["View Pool in id"]);
        await expect(
            target?.run(
                createFakeHandlerContext(createMessageInteraction("View Pool")),
            ),
        ).rejects.toThrow(TypeError);
    });

    it("runs a new message context menu with its interaction and the language", async () => {
        const { router } = createRouter();
        const run = vi.fn(async () => undefined);

        addMessageContextMenu(router, {
            ...createMessageContextMenuHandler("Report Pool"),
            run,
        });

        const interaction = createMessageInteraction("Report Pool");

        await router
            .resolve(interaction)
            ?.run(createFakeHandlerContext(interaction, "kr"));

        expect(run).toHaveBeenCalledExactlyOnceWith({
            interaction,
            language: "kr",
        });
    });

    describe("for legacy handlers", () => {
        it("keys a legacy module by its config name and runs it with the bot", async () => {
            const { router, interactions, bot } = createRouter();
            const userMenu = createLegacyContextMenu("View Pool", 8);
            const messageMenu = createLegacyContextMenu("Report Pool");

            router.addLegacy({
                kind: InteractionKind.UserContextMenu,
                module: userMenu,
            });
            router.addLegacy({
                kind: InteractionKind.MessageContextMenu,
                module: messageMenu,
            });

            expect([...interactions.contextMenu.user.keys()]).toEqual([
                "View Pool",
            ]);
            expect([...interactions.contextMenu.message.keys()]).toEqual([
                "Report Pool",
            ]);

            const interaction = createUserInteraction("View Pool");
            const target = router.resolve(interaction);

            expect(target).toMatchObject({
                kind: InteractionKind.UserContextMenu,
                cooldownSeconds: 8,
            });

            await target?.run(createFakeHandlerContext(interaction));

            expect(userMenu.run).toHaveBeenCalledExactlyOnceWith(
                bot,
                interaction,
            );
            expect(
                router.resolve(createMessageInteraction("Report Pool")),
            ).toMatchObject({ kind: InteractionKind.MessageContextMenu });
        });
    });

    describe("validate", () => {
        it("accepts a consistent set", () => {
            const { router } = createRouter();

            addUserContextMenu(
                router,
                createUserContextMenuHandler("View Pool"),
            );
            addMessageContextMenu(
                router,
                createMessageContextMenuHandler("Report Pool"),
            );

            expect(Array.from(router.validate())).toEqual([]);
        });

        it("rejects a context menu whose builder type does not match its kind", () => {
            const { router } = createRouter();

            addUserContextMenu(
                router,
                createUserContextMenuHandler(
                    "View Pool",
                    ApplicationCommandType.Message,
                ),
            );
            addMessageContextMenu(
                router,
                createMessageContextMenuHandler(
                    "Report Pool",
                    ApplicationCommandType.User,
                ),
            );

            const errors = Array.from(router.validate());

            expect(errors).toHaveLength(2);
            expect(errors[0]).toContain('"View Pool"');
            expect(errors[0]).toContain("User");
            expect(errors[1]).toContain('"Report Pool"');
            expect(errors[1]).toContain("Message");
        });

        it("rejects a name that two context menus register", () => {
            const { router } = createRouter();

            addUserContextMenu(
                router,
                createUserContextMenuHandler("View Pool"),
            );
            addUserContextMenu(
                router,
                createUserContextMenuHandler("View Pool"),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("twice"),
            ]);
        });

        it("rejects a name that both a legacy handler and a new one register", () => {
            const { router, interactions } = createRouter();

            interactions.contextMenu.user.set(
                "View Pool",
                createLegacyContextMenu("View Pool"),
            );
            interactions.contextMenu.message.set(
                "Report Pool",
                createLegacyContextMenu("Report Pool"),
            );
            addUserContextMenu(
                router,
                createUserContextMenuHandler("View Pool"),
            );
            addMessageContextMenu(
                router,
                createMessageContextMenuHandler("Report Pool"),
            );

            const errors = Array.from(router.validate());

            expect(errors).toHaveLength(2);
            expect(errors[0]).toMatch(/"View Pool".*legacy/);
            expect(errors[1]).toMatch(/"Report Pool".*legacy/);
        });

        it("rejects a builder that cannot produce its definition", () => {
            const { router } = createRouter();

            addUserContextMenu(router, {
                data: new ContextMenuCommandBuilder().setName("View Pool"),
                meta: {},
                run: async () => undefined,
            });

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining('"View Pool"'),
            ]);
        });

        it("rejects a handler that lacks the members of its interface", () => {
            const { router } = createRouter();

            router.addHandler({
                kind: InteractionKind.UserContextMenu,
                file: "contextmenus/user/x.js",
                instance: {},
            });

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("contextmenus/user/x.js"),
            ]);
        });
    });

    describe("getApplicationCommandJSON", () => {
        it("builds context menu JSON with the default contexts by type and name", () => {
            const { router } = createRouter();

            addUserContextMenu(
                router,
                createUserContextMenuHandler("View Pool"),
            );
            addMessageContextMenu(
                router,
                createMessageContextMenuHandler("Report Pool"),
            );

            expect(
                router.getApplicationCommandJSON(
                    "View Pool",
                    ApplicationCommandType.User,
                ),
            ).toMatchObject({
                name: "View Pool",
                type: ApplicationCommandType.User,
                contexts: [
                    InteractionContextType.Guild,
                    InteractionContextType.BotDM,
                    InteractionContextType.PrivateChannel,
                ],
                integration_types: [
                    ApplicationIntegrationType.GuildInstall,
                    ApplicationIntegrationType.UserInstall,
                ],
            });
            expect(
                router.getApplicationCommandJSON(
                    "Report Pool",
                    ApplicationCommandType.Message,
                ),
            ).toHaveProperty("type", ApplicationCommandType.Message);
        });

        it("returns nothing for an unknown name, the other type or a chat input command", () => {
            const { router } = createRouter();

            addUserContextMenu(
                router,
                createUserContextMenuHandler("View Pool"),
            );

            expect(
                router.getApplicationCommandJSON(
                    "View Pool",
                    ApplicationCommandType.Message,
                ),
            ).toBeUndefined();
            expect(
                router.getApplicationCommandJSON(
                    "Missing",
                    ApplicationCommandType.User,
                ),
            ).toBeUndefined();
            expect(
                router.getApplicationCommandJSON(
                    "View Pool",
                    ApplicationCommandType.ChatInput,
                ),
            ).toBeUndefined();
        });
    });
});
