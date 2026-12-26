import type { Bot } from "@core/Bot";
import {
    AutocompleteInteractionHandler,
    ButtonInteractionHandler,
    ChatInputInteractionHandler,
    MessageContextMenuInteractionHandler,
    ModalSubmitInteractionHandler,
    SubcommandGroupInteractionHandler,
    SubcommandInteractionHandler,
    UserContextMenuInteractionHandler,
} from "@core/interactions/decorators";
import type {
    IAutocompleteInteractionHandler,
    IButtonInteractionHandler,
    IChatInputInteractionHandler,
    IMessageContextMenuInteractionHandler,
    IModalSubmitInteractionHandler,
    ISubcommandGroupInteractionHandler,
    ISubcommandInteractionHandler,
    IUserContextMenuInteractionHandler,
} from "@core/interactions/handlers";
import { InteractionKind } from "@core/interactions/InteractionKind";
import type { IInteractionRegistry } from "@core/interactions/IInteractionRegistry";
import type { ChatInputMeta, SubcommandMeta } from "@core/interactions/meta";
import { dependencyTokens } from "@dependencies/tokens";
import { CommandCategory } from "@enums/core/CommandCategory";
import {
    createFakeHandlerContext,
    createEmptyBotInteractions,
    createFakeAutocomplete,
    createFakeBot,
    createFakeButton,
    createFakeChatInput,
    createFakeSingleToken,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import consola from "consola";
import {
    ApplicationCommandType,
    ContextMenuCommandBuilder,
    SlashCommandBuilder,
    SlashCommandSubcommandBuilder,
    SlashCommandSubcommandGroupBuilder,
} from "discord.js";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { inject } from "@dependencies/inject";
import type { DependencyContainer } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
    createLegacyAutocomplete,
    createLegacyButton,
    createLegacyCommand,
    createLegacyContextMenu,
    createLegacyModal,
    createLegacySubcommand,
} from "./routers/handlerFactories";

// Where the fixture modules find what they export. A fixture file is a CommonJS
// shim that looks itself up here, so that a test can export real decorated
// classes without compiling them.
const fixtureExportsKey = "__interactionLoaderFixtures";

const shim = `module.exports = globalThis.${fixtureExportsKey}.get(__filename);\n`;

const poolServiceToken = createFakeSingleToken<PoolService>("PoolService");

class PoolService {
    readonly name = "pool service";
}

const calls: string[] = [];

@ChatInputInteractionHandler()
class PoolCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("pool")
        .setDescription("Pool.");

    readonly meta = {
        category: CommandCategory.general,
        examples: [],
    } satisfies ChatInputMeta;
}

@SubcommandGroupInteractionHandler()
class PoolLeaderboardGroup implements ISubcommandGroupInteractionHandler {
    readonly data = new SlashCommandSubcommandGroupBuilder()
        .setName("leaderboard")
        .setDescription("Leaderboard.");

    readonly meta = {} satisfies SubcommandMeta;
}

@SubcommandInteractionHandler()
class PoolLeaderboardViewSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("view")
        .setDescription("View.");

    readonly meta = {} satisfies SubcommandMeta;

    async run() {
        calls.push("view.run");
    }
}

@SubcommandInteractionHandler()
class PoolInfoSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("info")
        .setDescription("Info.");

    readonly meta = {} satisfies SubcommandMeta;

    async run() {
        calls.push("info.run");
    }
}

@UserContextMenuInteractionHandler()
class ViewPoolUserMenu implements IUserContextMenuInteractionHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("View Pool")
        .setType(ApplicationCommandType.User);

    readonly meta = {};

    async run() {
        calls.push("viewPool.run");
    }
}

@MessageContextMenuInteractionHandler()
class ReportPoolMessageMenu implements IMessageContextMenuInteractionHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("Report Pool")
        .setType(ApplicationCommandType.Message);

    readonly meta = {};

    async run() {
        calls.push("reportPool.run");
    }
}

@ButtonInteractionHandler()
class PoolRefreshButton implements IButtonInteractionHandler {
    readonly meta = {};

    constructor(
        @inject(poolServiceToken) private readonly service: PoolService,
    ) {}

    async run() {
        calls.push(`refresh.run with ${this.service.name}`);
    }
}

@ButtonInteractionHandler()
class PoolCloseButton implements IButtonInteractionHandler {
    readonly meta = {};

    async run() {
        calls.push("close.run");
    }
}

@ModalSubmitInteractionHandler()
class PoolRenameModal implements IModalSubmitInteractionHandler {
    readonly meta = {};

    async run() {
        calls.push("rename.run");
    }
}

@AutocompleteInteractionHandler()
class PoolAutocomplete implements IAutocompleteInteractionHandler {
    async run() {
        calls.push("pool.autocomplete");
    }
}

@AutocompleteInteractionHandler()
class PoolInfoAutocomplete implements IAutocompleteInteractionHandler {
    async run() {
        calls.push("info.autocomplete");
    }
}

interface Fixture {
    readonly root: string;
    readonly bot: Bot;
    readonly container: DependencyContainer;
    readonly registry: IInteractionRegistry;
    readonly interactions: ReturnType<typeof createEmptyBotInteractions>;
}

describe("InteractionLoader", () => {
    const roots: string[] = [];
    const exportsByFile = new Map<string, unknown>();
    const containers: (DependencyContainer & AsyncDisposable)[] = [];

    beforeEach(() => {
        consola.pauseLogs();

        calls.length = 0;
        Reflect.set(globalThis, fixtureExportsKey, exportsByFile);
    });

    afterEach(async () => {
        consola.resumeLogs();

        exportsByFile.clear();

        for (const container of containers.splice(0)) {
            await container[Symbol.asyncDispose]();
        }

        for (const root of roots.splice(0)) {
            await rm(root, { recursive: true, force: true });
        }
    });

    // Creates an interactions folder where each module is a shim for what the
    // test supplies. The paths are relative to the folder and are written the
    // way the loader finds them.
    async function createFixture(
        modules: Readonly<Record<string, unknown>>,
        extraFiles: readonly string[] = [],
    ): Promise<Fixture> {
        const root = await realpath(
            await mkdtemp(join(tmpdir(), "mahiru-loader-")),
        );

        roots.push(root);

        for (const folder of [
            "commands",
            "contextmenus/message",
            "contextmenus/user",
            "modals",
            "autocomplete",
            "buttons",
        ]) {
            await mkdir(join(root, folder), { recursive: true });
        }

        for (const [path, exported] of Object.entries(modules)) {
            const file = join(root, path);

            await mkdir(dirname(file), { recursive: true });
            await writeFile(file, shim);

            exportsByFile.set(file, exported);
        }

        for (const path of extraFiles) {
            const file = join(root, path);

            await mkdir(dirname(file), { recursive: true });
            await writeFile(file, "throw new Error('must not be loaded');\n");
        }

        const interactions = createEmptyBotInteractions();
        const bot = createFakeBot(interactions);

        const container = await createTestContainer({
            instances: { discordClient: bot },
            overrides: (child) => {
                child.registerInstance(poolServiceToken, new PoolService());
            },
        });

        containers.push(container);

        return {
            root,
            bot,
            container,
            interactions,
            registry: container.resolve(dependencyTokens.interactionRegistry),
        };
    }

    function load(fixture: Fixture) {
        return fixture.container
            .resolve(dependencyTokens.interactionLoader)
            .load(fixture.root);
    }

    const newTree = {
        "commands/General/pool/pool.js": { PoolCommand },
        "commands/General/pool/subcommandGroups/pool-leaderboard/pool-leaderboard.js":
            { PoolLeaderboardGroup },
        "commands/General/pool/subcommandGroups/pool-leaderboard/subcommands/pool-leaderboard-view.js":
            { PoolLeaderboardViewSubcommand },
        "commands/General/pool/subcommands/pool-info.js": {
            PoolInfoSubcommand,
        },
        "contextmenus/user/viewPool.js": { ViewPoolUserMenu },
        "contextmenus/message/reportPool.js": { ReportPoolMessageMenu },
        "buttons/Pool/poolRefresh.js": { PoolRefreshButton },
        "modals/Pool/poolRename.js": { PoolRenameModal },
        "autocomplete/General/pool/pool.js": { PoolAutocomplete },
        "autocomplete/General/pool/subcommands/pool-info.js": {
            PoolInfoAutocomplete,
        },
    };

    describe("for legacy modules", () => {
        const legacyTree = () => ({
            "commands/General/pool/pool.js": createLegacyCommand("pool"),
            "commands/General/pool/subcommandGroups/pool-leaderboard/pool-leaderboard.js":
                createLegacySubcommand(),
            "commands/General/pool/subcommandGroups/pool-leaderboard/subcommands/pool-leaderboard-view.js":
                createLegacySubcommand(),
            "commands/General/pool/subcommands/pool-info.js":
                createLegacySubcommand(),
            "commands/General/another/another.js":
                createLegacyCommand("another"),
            "contextmenus/user/someFileName.js":
                createLegacyContextMenu("View Pool"),
            "contextmenus/message/otherFileName.js":
                createLegacyContextMenu("Report Pool"),
            "buttons/Pool/poolRefresh.js": createLegacyButton(),
            "modals/Pool/poolRename.js": createLegacyModal(),
            "autocomplete/General/pool/pool.js":
                createLegacyAutocomplete("pool"),
            "autocomplete/General/pool/subcommandGroups/pool-leaderboard/pool-leaderboard.js":
                { run: async () => undefined },
            "autocomplete/General/pool/subcommandGroups/pool-leaderboard/subcommands/pool-leaderboard-view.js":
                { run: async () => undefined },
            "autocomplete/General/pool/subcommands/pool-info.js": {
                run: async () => undefined,
            },
        });

        it("fills the bot's collections the way the old loaders did", async () => {
            const fixture = await createFixture(legacyTree(), [
                "commands/General/pool/subcommands/notes.txt",
            ]);

            await load(fixture);

            const { interactions } = fixture;
            const pool = interactions.chatInput.get("pool");

            // Sorted by name, like the old loader's `sort`.
            expect([...interactions.chatInput.keys()]).toEqual([
                "another",
                "pool",
            ]);
            expect(Object.keys(pool ?? {}).sort()).toEqual([
                "category",
                "config",
                "run",
                "subcommandGroups",
                "subcommands",
            ]);
            expect([...(pool?.subcommandGroups.keys() ?? [])]).toEqual([
                "pool-leaderboard",
            ]);
            expect([...(pool?.subcommands.keys() ?? [])]).toEqual([
                "pool-leaderboard-view",
                "pool-info",
            ]);
            expect(interactions.button.has("poolRefresh")).toBe(true);
            expect(interactions.modalSubmit.has("poolRename")).toBe(true);

            const autocomplete = interactions.autocomplete.get("pool");

            expect([...(autocomplete?.subcommandGroups.keys() ?? [])]).toEqual([
                "pool-leaderboard",
            ]);
            expect([...(autocomplete?.subcommands.keys() ?? [])]).toEqual([
                "pool-leaderboard-view",
                "pool-info",
            ]);
        });

        it("keys context menus by their config name and not their file name", async () => {
            const fixture = await createFixture(legacyTree());

            await load(fixture);

            expect([...fixture.interactions.contextMenu.user.keys()]).toEqual([
                "View Pool",
            ]);
            expect([
                ...fixture.interactions.contextMenu.message.keys(),
            ]).toEqual(["Report Pool"]);
        });

        it("ignores files that are not modules and directories in subcommand folders", async () => {
            const fixture = await createFixture(legacyTree(), [
                "commands/General/pool/subcommands/notes.txt",
                "commands/General/pool/subcommands/folder.js/inner.js",
            ]);

            await expect(load(fixture)).resolves.toBeUndefined();
        });
    });

    describe("for class-based handlers", () => {
        it("registers the handlers and projects commands into the bot", async () => {
            const fixture = await createFixture(newTree);

            await load(fixture);

            expect(fixture.registry.validate()).toEqual([]);
            expect(fixture.interactions.chatInput.has("pool")).toBe(true);
            expect(
                fixture.registry.getApplicationCommandJSON(
                    "pool",
                    ApplicationCommandType.ChatInput,
                ),
            ).toMatchObject({
                options: [{ name: "leaderboard" }, { name: "info" }],
            });
            expect(
                fixture.registry.getApplicationCommandJSON(
                    "View Pool",
                    ApplicationCommandType.User,
                ),
            ).toHaveProperty("name", "View Pool");
            expect(
                fixture.registry.getApplicationCommandJSON(
                    "Report Pool",
                    ApplicationCommandType.Message,
                ),
            ).toHaveProperty("name", "Report Pool");
        });

        it("runs the handlers through the registry", async () => {
            const fixture = await createFixture(newTree);

            await load(fixture);

            const chatInput = createFakeChatInput({
                commandName: "pool",
                subcommand: "info",
            });
            const user = createFakeUserContextMenu({
                commandName: "View Pool",
                targetUser: createFakeUser(),
            });
            const autocomplete = createFakeAutocomplete({
                commandName: "pool",
                subcommand: "info",
                focused: { name: "a", value: "" },
            });

            await fixture.registry
                .resolve(chatInput)
                ?.run(createFakeHandlerContext(chatInput));
            await fixture.registry
                .resolve(user)
                ?.run(createFakeHandlerContext(user));
            await fixture.registry.resolveAutocomplete(autocomplete)?.(
                createFakeHandlerContext(autocomplete),
            );

            expect(calls).toEqual([
                "info.run",
                "viewPool.run",
                "info.autocomplete",
            ]);
        });

        it("injects the constructor dependencies of a handler", async () => {
            const fixture = await createFixture({
                "buttons/Pool/poolRefresh.js": { PoolRefreshButton },
            });

            await load(fixture);

            const button = createFakeButton({ customId: "poolRefresh#1" });

            await fixture.registry
                .resolve(button)
                ?.run(createFakeHandlerContext(button));

            expect(calls).toEqual(["refresh.run with pool service"]);
            expect(
                fixture.registry.resolve(
                    createFakeButton({ customId: "missing" }),
                ),
            ).toBeUndefined();
        });

        it("resolves a handler once, as a singleton", async () => {
            const fixture = await createFixture({
                "buttons/Pool/poolRefresh.js": { PoolRefreshButton },
            });

            await load(fixture);

            expect(fixture.container.resolve(PoolRefreshButton)).toBe(
                fixture.container.resolve(PoolRefreshButton),
            );
        });
    });

    describe("when the handlers are invalid", () => {
        it("rejects a legacy subcommand inside a class-based command", async () => {
            const fixture = await createFixture({
                "commands/General/pool/pool.js": { PoolCommand },
                "commands/General/pool/subcommands/pool-info.js":
                    createLegacySubcommand(),
            });

            await expect(load(fixture)).rejects.toThrow(/pool-info/);
            expect(fixture.interactions.chatInput.has("pool")).toBe(false);
        });

        it("rejects a handler that is in the folder of another kind", async () => {
            const fixture = await createFixture({
                "modals/Pool/poolClose.js": { PoolCloseButton },
            });

            await expect(load(fixture)).rejects.toThrow(
                new RegExp(
                    `modals/Pool/poolClose.js.*${InteractionKind[InteractionKind.Button]}.*${InteractionKind[InteractionKind.ModalSubmit]}`,
                ),
            );
        });

        it("rejects a module that exports more than one handler class", async () => {
            const fixture = await createFixture({
                "buttons/Pool/poolRefresh.js": {
                    PoolRefreshButton,
                    PoolCloseButton,
                },
            });

            await expect(load(fixture)).rejects.toThrow(
                /buttons\/Pool\/poolRefresh\.js exports more than one handler class/,
            );
        });

        it("does not project into the bot when validation fails", async () => {
            const fixture = await createFixture({
                ...newTree,
                "commands/General/another/another.js": { PoolCommand },
            });

            await expect(load(fixture)).rejects.toThrow(
                "The interaction handlers are invalid",
            );
            expect(fixture.interactions.chatInput.size).toBe(0);
        });

        it("lists every mistake in one error", async () => {
            const fixture = await createFixture({
                "modals/Pool/poolClose.js": { PoolCloseButton },
                "buttons/Pool/poolRefresh.js": {
                    PoolRefreshButton,
                    PoolCloseButton,
                },
            });

            await expect(load(fixture)).rejects.toThrow(
                /- .*poolClose\.js[\s\S]*- .*poolRefresh\.js/,
            );
        });
    });

    it("loads nothing from a folder that has no modules", async () => {
        const fixture = await createFixture({});

        await expect(load(fixture)).resolves.toBeUndefined();
        expect(fixture.interactions.chatInput.size).toBe(0);
    });

    it("rejects when an optional folder cannot be read for a reason other than being missing", async () => {
        // A file where the folder of subcommand groups should be.
        const fixture = await createFixture(
            { "commands/General/pool/pool.js": { PoolCommand } },
            ["commands/General/pool/subcommandGroups"],
        );

        await expect(load(fixture)).rejects.toMatchObject({ code: "ENOTDIR" });
    });
});
