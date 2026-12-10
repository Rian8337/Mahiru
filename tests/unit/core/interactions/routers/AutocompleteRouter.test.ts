import type { IAutocompleteInteractionHandler } from "@core/interactions/handlers";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { AutocompleteRouter } from "@core/interactions/routers/AutocompleteRouter";
import {
    createEmptyBotInteractions,
    createFakeAutocomplete,
    createFakeBot,
    createFakeChatInput,
    createFakeHandlerContext,
} from "@test/fakes";
import { describe, expect, it, vi } from "vitest";
import {
    addAutocomplete,
    addAutocompleteGroup,
    addAutocompleteSubcommand,
    createLegacyAutocomplete,
    createLegacyCommand,
} from "./handlerFactories";

function createRouter() {
    const interactions = createEmptyBotInteractions();
    const bot = createFakeBot(interactions);
    const router = new AutocompleteRouter(bot);

    return { router, interactions, bot };
}

const focused = { name: "player", value: "" };

function createHandler(
    name: string,
    seen: string[] = [],
): IAutocompleteInteractionHandler {
    return {
        run: async () => {
            seen.push(name);
        },
    };
}

describe("AutocompleteRouter", () => {
    it("routes autocomplete interactions only", () => {
        const { router } = createRouter();

        expect(
            router.canRoute(
                createFakeAutocomplete({ commandName: "pool", focused }),
            ),
        ).toBe(true);
        expect(
            router.canRoute(createFakeChatInput({ commandName: "pool" })),
        ).toBe(false);
    });

    it("returns nothing when no handler is registered", () => {
        const { router } = createRouter();

        expect(
            router.resolveAutocomplete(
                createFakeAutocomplete({ commandName: "pool", focused }),
            ),
        ).toBeUndefined();
    });

    it("stores legacy handlers in the bot's collection like the old loader did", () => {
        const { router, interactions } = createRouter();
        const sub = { run: async () => undefined };

        router.addLegacy({
            kind: InteractionKind.Autocomplete,
            level: "command",
            command: "pool",
            module: createLegacyAutocomplete("pool"),
        });
        router.addLegacy({
            kind: InteractionKind.Autocomplete,
            level: "group",
            command: "pool",
            key: "pool-leaderboard",
            module: sub,
        });
        router.addLegacy({
            kind: InteractionKind.Autocomplete,
            level: "subcommand",
            command: "pool",
            groupKey: "pool-leaderboard",
            key: "pool-leaderboard-view",
            module: sub,
        });

        const entry = interactions.autocomplete.get("pool");

        expect(Object.keys(entry ?? {}).sort()).toEqual([
            "config",
            "run",
            "subcommandGroups",
            "subcommands",
        ]);
        expect([...(entry?.subcommandGroups.keys() ?? [])]).toEqual([
            "pool-leaderboard",
        ]);
        expect([...(entry?.subcommands.keys() ?? [])]).toEqual([
            "pool-leaderboard-view",
        ]);
    });

    it("runs a legacy handler with the bot", async () => {
        const { router, interactions, bot } = createRouter();
        const handler = createLegacyAutocomplete("pool");
        const interaction = createFakeAutocomplete({
            commandName: "pool",
            focused,
        });

        interactions.autocomplete.set("pool", handler);

        await router.resolveAutocomplete(interaction)?.(
            createFakeHandlerContext(interaction),
        );

        expect(handler.run).toHaveBeenCalledExactlyOnceWith(bot, interaction);
    });

    it("runs a new handler with its interaction and the language", async () => {
        const { router } = createRouter();
        const run = vi.fn(async () => undefined);

        addAutocomplete(router, "pool", { run });

        const interaction = createFakeAutocomplete({
            commandName: "pool",
            focused,
        });

        await router.resolveAutocomplete(interaction)?.(
            createFakeHandlerContext(interaction, "kr"),
        );

        expect(run).toHaveBeenCalledExactlyOnceWith({
            interaction,
            language: "kr",
        });
    });

    it("picks the most specific new handler", async () => {
        const { router } = createRouter();
        const seen: string[] = [];

        addAutocomplete(router, "pool", createHandler("pool", seen));
        addAutocompleteGroup(
            router,
            "pool",
            "pool-leaderboard",
            createHandler("pool-leaderboard", seen),
        );
        addAutocompleteSubcommand(
            router,
            "pool",
            "pool-leaderboard",
            "pool-leaderboard-view",
            createHandler("pool-leaderboard-view", seen),
        );
        addAutocompleteSubcommand(
            router,
            "pool",
            null,
            "pool-info",
            createHandler("pool-info", seen),
        );

        const cases = [
            [
                { subcommand: "view", group: "leaderboard" },
                "pool-leaderboard-view",
            ],
            [{ subcommand: "info" }, "pool-info"],
            [{ subcommand: "other", group: "leaderboard" }, "pool-leaderboard"],
            [{ subcommand: "other" }, "pool"],
            [{}, "pool"],
        ] as const;

        for (const [target, expected] of cases) {
            const interaction = createFakeAutocomplete({
                commandName: "pool",
                focused,
                ...target,
            });

            seen.length = 0;

            await router.resolveAutocomplete(interaction)?.(
                createFakeHandlerContext(interaction),
            );

            expect(seen).toEqual([expected]);
        }
    });

    it("reports which model each command's tree uses", () => {
        const { router, interactions } = createRouter();

        interactions.autocomplete.set(
            "legacy",
            createLegacyAutocomplete("legacy"),
        );
        addAutocomplete(router, "new", createHandler("new"));

        expect(new Map(router.getAutocompleteTrees())).toEqual(
            new Map([
                ["legacy", "legacy"],
                ["new", "classBased"],
            ]),
        );
    });

    describe("validate", () => {
        it("accepts a consistent tree", () => {
            const { router } = createRouter();

            addAutocomplete(router, "pool", createHandler("pool"));
            addAutocompleteSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                createHandler("pool-info"),
            );

            expect(Array.from(router.validate())).toEqual([]);
        });

        it("rejects a new subhandler under a legacy handler", () => {
            const { router, interactions } = createRouter();

            interactions.autocomplete.set(
                "pool",
                createLegacyAutocomplete("pool"),
            );
            addAutocompleteSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                createHandler("pool-info"),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("legacy"),
            ]);
        });

        it("rejects subhandlers without a parent", () => {
            const { router } = createRouter();

            addAutocomplete(router, "pool", createHandler("pool"));
            addAutocompleteSubcommand(
                router,
                "pool",
                "pool-leaderboard",
                "pool-leaderboard-view",
                createHandler("view"),
            );
            addAutocompleteGroup(
                router,
                "ranking",
                "ranking-top",
                createHandler("top"),
            );

            const errors = Array.from(router.validate());

            expect(errors).toHaveLength(2);
            expect(errors[0]).toContain("has no parent");
            expect(errors[1]).toContain("ranking-top");
        });

        it("rejects a legacy subhandler inside a new tree", () => {
            const { router } = createRouter();

            addAutocomplete(router, "pool", createHandler("pool"));
            router.addLegacy({
                kind: InteractionKind.Autocomplete,
                level: "subcommand",
                command: "pool",
                groupKey: null,
                key: "pool-info",
                module: { run: async () => undefined },
            });

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("pool-info"),
            ]);
        });

        it("rejects a name that both a legacy handler and a new one register", () => {
            const { router, interactions } = createRouter();

            interactions.autocomplete.set(
                "ranking",
                createLegacyAutocomplete("ranking"),
            );
            addAutocomplete(router, "ranking", createHandler("ranking"));

            expect(Array.from(router.validate())).toEqual([
                expect.stringMatching(/"ranking".*legacy/),
            ]);
        });

        it("rejects a handler that lacks run", () => {
            const { router } = createRouter();

            router.addHandler({
                kind: InteractionKind.Autocomplete,
                level: "command",
                file: "autocomplete/General/x/x.js",
                command: "x",
                instance: {},
            });

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("autocomplete/General/x/x.js"),
            ]);
        });
    });

    it("refuses legacy entries of other kinds", () => {
        const { router } = createRouter();

        expect(() => {
            router.addLegacy({
                kind: InteractionKind.ChatInput,
                name: "pool",
                module: createLegacyCommand("pool"),
            });
        }).toThrow(TypeError);
    });
});
