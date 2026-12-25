import { listEventUtilityNames } from "@core/listEventUtilityNames";
import { loadCommonJsModule } from "@core/loadCommonJsModule";
import type { IInteractionRegistry } from "@core/interactions/IInteractionRegistry";
import { dependencyTokens } from "@dependencies/tokens";
import {
    createEmptyBotInteractions,
    createFakeAutocomplete,
    createFakeBot,
    createFakeChatInput,
    createFakeGuild,
    createFakeHandlerContext,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { CommandCategory } from "@enums/core/CommandCategory";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import consola from "consola";
import {
    ApplicationCommandOptionType,
    ApplicationCommandType,
    ApplicationIntegrationType,
    ChannelType,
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

    it("assembled booster JSON matches the legacy options", () => {
        // The options of the legacy `config.options` of `/booster`, converted
        // to API JSON by hand. A builder spells out the `required: false` and
        // the empty `options` that the legacy options left out.
        const { String: string, Subcommand: subcommand } =
            ApplicationCommandOptionType;

        expect(
            registry.getApplicationCommandJSON(
                "booster",
                ApplicationCommandType.ChatInput,
            ),
        ).toEqual({
            type: ApplicationCommandType.ChatInput,
            name: "booster",
            description: "Manages booster roles.",
            options: [
                {
                    type: subcommand,
                    name: "claim",
                    description:
                        "Claim your booster role. As of now, only 20 boosters can claim their booster role.",
                    options: [],
                },
                {
                    type: subcommand,
                    name: "color",
                    description: "Change your booster role's color.",
                    options: [
                        {
                            type: string,
                            name: "type",
                            description: "The type of color to set.",
                            required: true,
                            choices: [
                                { name: "Solid", value: "solid" },
                                { name: "Gradient", value: "gradient" },
                                { name: "Holographic", value: "holographic" },
                            ],
                        },
                        {
                            type: string,
                            name: "primarycolor",
                            description:
                                "The primary color to set. Required for solid and gradient types.",
                            required: false,
                        },
                        {
                            type: string,
                            name: "secondarycolor",
                            description:
                                "The secondary color to set. Required for gradient type.",
                            required: false,
                        },
                    ],
                },
                {
                    type: subcommand,
                    name: "icon",
                    description:
                        "Change your booster role's icon to a server emoji.",
                    options: [
                        {
                            type: string,
                            name: "emoji",
                            description:
                                "The name of the server emoji to set as the icon.",
                            required: false,
                            autocomplete: true,
                        },
                    ],
                },
                {
                    type: subcommand,
                    name: "name",
                    description: "Change your booster role's name.",
                    options: [
                        {
                            type: string,
                            name: "name",
                            description: "The new name for your booster role.",
                            required: true,
                            max_length: 100,
                        },
                    ],
                },
                {
                    type: subcommand,
                    name: "remove",
                    description: "Remove your booster role.",
                    options: [],
                },
            ],
            // Legacy `booster` set only `integrationTypes`, so `/deploy` gave
            // it the default contexts and installed it in guilds only.
            contexts: [
                InteractionContextType.Guild,
                InteractionContextType.BotDM,
                InteractionContextType.PrivateChannel,
            ],
            integration_types: [ApplicationIntegrationType.GuildInstall],
            default_member_permissions: null,
        });
    });

    it("projects booster into the legacy collection for /help, in the tools category", () => {
        expect(interactions.chatInput.get("booster")).toMatchObject({
            category: CommandCategory.tools,
            config: {
                name: "booster",
                description: "Manages booster roles.",
                example: [],
                integrationTypes: [ApplicationIntegrationType.GuildInstall],
                replyEphemeral: true,
                // `/help` builds its usage line from the nested options and
                // their `required` flags.
                options: [
                    { name: "claim", options: [] },
                    {
                        name: "color",
                        options: [
                            { name: "type", required: true },
                            { name: "primarycolor", required: false },
                            { name: "secondarycolor", required: false },
                        ],
                    },
                    {
                        name: "icon",
                        options: [{ name: "emoji", required: false }],
                    },
                    {
                        name: "name",
                        options: [{ name: "name", required: true }],
                    },
                    { name: "remove", options: [] },
                ],
            },
        });
    });

    it("merges the cooldown of a booster subcommand and the ephemeral reply of the command", () => {
        const target = registry.resolve(
            createFakeChatInput({
                commandName: "booster",
                subcommand: "claim",
            }),
        );

        expect(target).toMatchObject({
            logName: "booster",
            subcommand: "booster-claim",
            cooldownSeconds: 10,
            replyEphemeral: true,
        });
    });

    it("routes the booster emoji autocomplete to its class-based handler", async () => {
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis: [{ id: "e1", name: "Smile" }] }),
            focused: { name: "emoji", value: "smi" },
        });
        const run = registry.resolveAutocomplete(interaction);

        if (!run) {
            throw new Error("The booster autocomplete was not found.");
        }

        await run(createFakeHandlerContext(interaction));

        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith([
            { name: "Smile", value: "e1" },
        ]);
        // Only a legacy handler is in the legacy collection.
        expect(interactions.autocomplete.has("booster")).toBe(false);
    });

    it("assembled ticket JSON matches the legacy options", () => {
        // The options of the legacy `config.options` of `/ticket`, converted
        // to API JSON by hand, like the booster ones above.
        const {
            Channel: channel,
            Integer: integer,
            String: string,
            Subcommand: subcommand,
            User: user,
        } = ApplicationCommandOptionType;

        const ticketOptions = [
            {
                type: user,
                name: "author",
                description:
                    "The user who opened the ticket. If unspecified, will default to the ticket in the channel.",
                required: false,
            },
            {
                type: integer,
                name: "id",
                description:
                    "The ID of the ticket. If unspecified, will default to the ticket in the channel.",
                required: false,
                min_value: 1,
            },
        ];
        const statusOption = {
            type: integer,
            name: "status",
            description:
                "The ticket status to filter for. If unspecified, no status filter is applied.",
            required: false,
            choices: [
                { name: "Open", value: SupportTicketStatus.open },
                { name: "Closed", value: SupportTicketStatus.closed },
            ],
        };
        const ticketSubcommand = (name: string, description: string) => ({
            type: subcommand,
            name,
            description,
            options: ticketOptions,
        });

        expect(
            registry.getApplicationCommandJSON(
                "ticket",
                ApplicationCommandType.ChatInput,
            ),
        ).toEqual({
            type: ApplicationCommandType.ChatInput,
            name: "ticket",
            description: "Primary interface of the ticket system.",
            options: [
                ticketSubcommand("assign", "Assigns yourself to a ticket."),
                {
                    type: subcommand,
                    name: "assigned",
                    description: "Lists all tickets that you are assigned to.",
                    options: [
                        {
                            type: user,
                            name: "author",
                            description:
                                "The ticket author to list for. If unspecified, all ticket authors will be listed.",
                            required: false,
                        },
                        statusOption,
                    ],
                },
                ticketSubcommand("close", "Closes a ticket."),
                {
                    type: subcommand,
                    name: "create",
                    description: "Creates a new ticket.",
                    options: [
                        {
                            type: string,
                            name: "preset",
                            description: "The preset to use.",
                            required: false,
                            autocomplete: true,
                        },
                    ],
                },
                ticketSubcommand("edit", "Edits a ticket."),
                {
                    type: subcommand,
                    name: "list",
                    description: "Lists all tickets from you or a user.",
                    options: [
                        {
                            type: user,
                            name: "author",
                            description:
                                "The user who opened the ticket. Defaults to yourself.",
                            required: false,
                        },
                        statusOption,
                    ],
                },
                {
                    type: subcommand,
                    name: "move",
                    description: "Moves a ticket to a channel.",
                    options: [
                        {
                            type: channel,
                            name: "channel",
                            description: "The channel to move the ticket to.",
                            required: true,
                            channel_types: [
                                ChannelType.GuildText,
                                ChannelType.GuildForum,
                            ],
                        },
                        ...ticketOptions,
                    ],
                },
                {
                    type: subcommand,
                    name: "presets",
                    description: "Lists all available ticket presets.",
                    options: [],
                },
                ticketSubcommand("reopen", "Reopens a ticket."),
                ticketSubcommand(
                    "unassign",
                    "Unassigns a yourself from a ticket.",
                ),
                ticketSubcommand("view", "Views a ticket."),
            ],
            contexts: [InteractionContextType.Guild],
            integration_types: [
                ApplicationIntegrationType.GuildInstall,
                ApplicationIntegrationType.UserInstall,
            ],
            default_member_permissions: null,
        });
    });

    it("merges the cooldown of a ticket subcommand and the ephemeral reply of the command", () => {
        const target = registry.resolve(
            createFakeChatInput({
                commandName: "ticket",
                subcommand: "create",
            }),
        );

        expect(target).toMatchObject({
            logName: "ticket",
            subcommand: "ticket-create",
            cooldownSeconds: 30,
            replyEphemeral: true,
            instantDeferInDebug: false,
        });
    });

    it("routes the ticket preset autocomplete to its class-based handler", () => {
        const interaction = createFakeAutocomplete({
            commandName: "ticket",
            subcommand: "create",
            focused: { name: "preset", value: "reb" },
        });

        expect(registry.resolveAutocomplete(interaction)).toBeDefined();
        // Only a legacy handler is in the legacy collection.
        expect(interactions.autocomplete.has("ticket")).toBe(false);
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
