import { listEventUtilityNames } from "@core/listEventUtilityNames";
import { loadCommonJsModule } from "@core/loadCommonJsModule";
import type { IInteractionRegistry } from "@core/interactions/IInteractionRegistry";
import { dependencyTokens } from "@dependencies/tokens";
import { createEmptyBotInteractions, createFakeBot } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { CommandCategory } from "@enums/core/CommandCategory";
import consola from "consola";
import {
    ApplicationCommandType,
    ApplicationIntegrationType,
    InteractionContextType,
} from "discord.js";
import { execFile } from "node:child_process";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { readdir, rm } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);

const projectRoot = resolve(__dirname, "../../../..");

// The tree is compiled into a folder of its own, so that this test neither
// needs `dist` nor changes it. The folder is a direct child of the project
// root, like `dist`, because some modules read `package.json` by a path that is
// relative to their depth in the tree. The folder is ignored by git.
const outDir = join(projectRoot, ".cache-interaction-tree");

// Runs a Node script of a dependency. A failure carries what the script printed,
// because the error of a failed process only holds its exit code.
async function runScript(script: string, arguments_: string[]) {
    try {
        await execFileAsync(
            process.execPath,
            [join(projectRoot, script), ...arguments_],
            { cwd: projectRoot },
        );
    } catch (error) {
        const output =
            typeof error === "object" && error !== null
                ? [Reflect.get(error, "stdout"), Reflect.get(error, "stderr")]
                      .filter((part) => typeof part === "string")
                      .join("\n")
                : String(error);

        throw new Error(`${script} failed:\n${output}`, { cause: error });
    }
}

async function buildTree() {
    const arguments_ = ["-p", "tsconfig.build.json", "--outDir", outDir];

    await runScript("node_modules/typescript/bin/tsc", arguments_);
    await runScript("node_modules/tsc-alias/dist/bin/index.js", arguments_);
}

// Lists the names of the event modules and, for each, its utility modules, the
// way `EventLoader.load` finds them.
async function listEventModules(): Promise<
    { event: string; modules: string[] }[]
> {
    const eventsPath = join(outDir, "events");
    const result: { event: string; modules: string[] }[] = [];

    for (const event of await readdir(eventsPath)) {
        const utilities = await listEventUtilityNames(join(eventsPath, event));

        result.push({
            event,
            modules: [
                join(eventsPath, event, event),
                ...utilities.map((name) =>
                    join(eventsPath, event, "utils", name),
                ),
            ],
        });
    }

    return result;
}

describe("the real interaction tree", () => {
    const interactions = createEmptyBotInteractions();

    let container: Awaited<ReturnType<typeof createTestContainer>> | undefined;
    let registry: IInteractionRegistry;

    beforeAll(async () => {
        // A run that was killed may have left its output behind.
        await rm(outDir, { recursive: true, force: true });

        await buildTree();

        const bot = createFakeBot(interactions);

        container = await createTestContainer({
            instances: { discordClient: bot },
        });
        registry = container.resolve(dependencyTokens.interactionRegistry);

        consola.pauseLogs();

        try {
            await container
                .resolve(dependencyTokens.interactionLoader)
                .load(join(outDir, "interactions"));
        } finally {
            consola.resumeLogs();
        }
    }, 300_000);

    afterAll(async () => {
        try {
            await container?.[Symbol.asyncDispose]();
        } finally {
            await rm(outDir, { recursive: true, force: true });
        }
    });

    it("has no validation errors", () => {
        expect(registry.validate()).toEqual([]);
    });

    it("loads handlers of every kind", () => {
        expect(interactions.chatInput.size).toBeGreaterThan(0);
        expect(interactions.contextMenu.message.size).toBeGreaterThan(0);
        expect(interactions.contextMenu.user.size).toBeGreaterThan(0);
        expect(interactions.modalSubmit.size).toBeGreaterThan(0);
        expect(interactions.autocomplete.size).toBeGreaterThan(0);
        expect(interactions.button.size).toBeGreaterThan(0);
    });

    it("keeps chat input commands sorted by name", () => {
        const names = [...interactions.chatInput.keys()];

        expect(names).toEqual([...names].sort());
    });

    it("loads ping as a class-based command that /help and /deploy can see", () => {
        // A command that the registry deploys is class-based: legacy commands have no builder.
        expect(
            registry.getApplicationCommandJSON(
                "ping",
                ApplicationCommandType.ChatInput,
            ),
        ).toMatchObject({
            name: "ping",
            description: "Pong!",
            options: [],
            contexts: [
                InteractionContextType.Guild,
                InteractionContextType.BotDM,
                InteractionContextType.PrivateChannel,
            ],
            integration_types: [
                ApplicationIntegrationType.GuildInstall,
                ApplicationIntegrationType.UserInstall,
            ],
            default_member_permissions: null,
        });

        expect(interactions.chatInput.get("ping")).toMatchObject({
            category: CommandCategory.general,
            config: {
                name: "ping",
                description: "Pong!",
                example: [
                    {
                        command: "ping",
                        description: "will give my websocket ping to Discord.",
                    },
                ],
            },
        });
    });

    it("loads subcommands of at least one chat input command", () => {
        const subcommandCounts = [...interactions.chatInput.values()].map(
            (command) => command.subcommands.size,
        );

        expect(Math.max(...subcommandCounts)).toBeGreaterThan(0);
    });

    // `EventLoader.load` loads these modules through `loadCommonJsModule`, and a
    // failure there stops every start of the bot. Logging in is not needed to
    // find that out.
    it("loads every event module and event utility, each with a run function", async () => {
        const events = await listEventModules();

        expect(events.length).toBeGreaterThan(0);

        const withoutRun: string[] = [];

        for (const { modules } of events) {
            for (const path of modules) {
                const exported =
                    loadCommonJsModule<Record<string, unknown>>(path);

                if (typeof exported.run !== "function") {
                    withoutRun.push(path);
                }
            }
        }

        expect(withoutRun).toEqual([]);
    });
});
