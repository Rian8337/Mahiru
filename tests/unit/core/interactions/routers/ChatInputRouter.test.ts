import { Config } from "@core/Config";
import {
    ChatInputInteractionHandler,
    SubcommandGroupInteractionHandler,
    SubcommandInteractionHandler,
} from "@core/interactions/decorators";
import type {
    IChatInputInteractionHandler,
    ISubcommandGroupInteractionHandler,
    ISubcommandInteractionHandler,
} from "@core/interactions/handlers";
import { InteractionKind } from "@core/interactions/InteractionKind";
import type { ChatInputMeta, SubcommandMeta } from "@core/interactions/meta";
import type { Permission } from "@core/interactions/Permission";
import { AutocompleteRouter } from "@core/interactions/routers/AutocompleteRouter";
import { ChatInputRouter } from "@core/interactions/routers/ChatInputRouter";
import { CommandCategory } from "@enums/core/CommandCategory";
import type { Language } from "@localization/base/Language";
import {
    createFakeHandlerContext,
    createEmptyBotInteractions,
    createFakeBot,
    createFakeButton,
    createFakeChatInput,
    createFakeResponder,
    createFakeUser,
} from "@test/fakes";
import { MessageFormatter } from "@discord/MessageFormatter";
import { I18nService } from "@services/i18n/I18nService";
import { buildTestConfig } from "@test/setup/testConfig";
import { PermissionHelper } from "@utils/helpers/PermissionHelper";
import {
    ApplicationCommandOptionType,
    ApplicationCommandType,
    ApplicationIntegrationType,
    InteractionContextType,
    PermissionsBitField,
    SlashCommandBuilder,
    SlashCommandSubcommandBuilder,
    SlashCommandSubcommandGroupBuilder,
} from "discord.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    addAutocomplete,
    addChatInput,
    addSubcommand,
    addSubcommandGroup,
    createChatInputHandler,
    createGroupHandler,
    createLegacyAutocomplete,
    createLegacyCommand,
    createLegacySubcommand,
    createSubcommandHandler,
} from "./handlerFactories";

// What the sample handlers did, in order.
const calls: string[] = [];

// Whether the sample handlers allow the chain to continue.
const allow = { parent: true, group: true };

@ChatInputInteractionHandler()
class PoolCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("pool")
        .setDescription("Pool.");

    readonly meta = {
        category: CommandCategory.general,
        examples: [],
        cooldown: 3,
    } satisfies ChatInputMeta;

    async beforeSubcommand() {
        calls.push("pool.beforeSubcommand");

        return allow.parent;
    }
}

@SubcommandGroupInteractionHandler()
class PoolLeaderboardGroup implements ISubcommandGroupInteractionHandler {
    readonly data = new SlashCommandSubcommandGroupBuilder()
        .setName("leaderboard")
        .setDescription("Leaderboard.");

    readonly meta = {
        cooldown: 10,
        replyEphemeral: true,
    } satisfies SubcommandMeta;

    async beforeSubcommand() {
        calls.push("leaderboard.beforeSubcommand");

        return allow.group;
    }
}

@SubcommandInteractionHandler()
class PoolLeaderboardViewSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("view")
        .setDescription("View.")
        .addStringOption((option) =>
            option.setName("player").setDescription("The player."),
        );

    readonly meta = {
        cooldown: 7,
        instantDeferInDebug: false,
    } satisfies SubcommandMeta;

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

function createRouter() {
    const interactions = createEmptyBotInteractions();
    const bot = createFakeBot(interactions);
    const responder = createFakeResponder();

    const router = new ChatInputRouter(
        bot,
        responder,
        new I18nService(),
        new MessageFormatter(buildTestConfig()),
    );

    return { router, interactions, bot, responder };
}

// Registers the sample tree: pool, its leaderboard group with a view
// subcommand, and a top-level info subcommand.
function registerPoolTree(router: ChatInputRouter) {
    addChatInput(router, "pool", new PoolCommand());
    addSubcommandGroup(
        router,
        "pool",
        "pool-leaderboard",
        new PoolLeaderboardGroup(),
    );
    addSubcommand(
        router,
        "pool",
        "pool-leaderboard",
        "pool-leaderboard-view",
        new PoolLeaderboardViewSubcommand(),
    );
    addSubcommand(router, "pool", null, "pool-info", new PoolInfoSubcommand());
}

beforeEach(() => {
    calls.length = 0;
    allow.parent = true;
    allow.group = true;
});

describe("ChatInputRouter", () => {
    describe("validate", () => {
        it("accepts a consistent tree", () => {
            const { router } = createRouter();

            registerPoolTree(router);

            expect(Array.from(router.validate())).toEqual([]);
        });

        it("rejects a builder name that differs from its folder", () => {
            const { router } = createRouter();

            addChatInput(
                router,
                "pool",
                createChatInputHandler("ranking", { run: async () => {} }),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining('"pool"'),
            ]);
            expect(Array.from(router.validate())[0]).toContain('"ranking"');
        });

        it("rejects a subcommand and a group whose builder name differs from their file", () => {
            const { router } = createRouter();

            addChatInput(router, "pool", new PoolCommand());
            addSubcommandGroup(
                router,
                "pool",
                "pool-leaderboard",
                createGroupHandler("ranking"),
            );
            addSubcommand(
                router,
                "pool",
                "pool-leaderboard",
                "pool-leaderboard-view",
                createSubcommandHandler("show"),
            );

            const errors = Array.from(router.validate());

            expect(errors).toHaveLength(2);
            expect(errors[0]).toContain("pool-leaderboard");
            expect(errors[0]).toContain('"ranking"');
            expect(errors[1]).toContain("pool-leaderboard-view");
            expect(errors[1]).toContain('"show"');
        });

        it("rejects a file name that does not start with its parent's name", () => {
            const { router } = createRouter();

            addChatInput(router, "pool", new PoolCommand());
            addSubcommand(
                router,
                "pool",
                null,
                "other-info",
                createSubcommandHandler("info"),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining('"other-info"'),
            ]);
        });

        it("rejects a subcommand without a parent", () => {
            const { router } = createRouter();

            addSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                new PoolInfoSubcommand(),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("has no parent"),
            ]);
        });

        it("rejects a subcommand and a group without a parent group or command", () => {
            const { router } = createRouter();

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", { run: async () => undefined }),
            );
            addSubcommand(
                router,
                "pool",
                "pool-leaderboard",
                "pool-leaderboard-view",
                new PoolLeaderboardViewSubcommand(),
            );
            addSubcommandGroup(
                router,
                "ranking",
                "ranking-top",
                createGroupHandler("top"),
            );

            const errors = Array.from(router.validate());

            expect(errors).toHaveLength(2);
            expect(errors[0]).toContain("pool-leaderboard-view");
            expect(errors[0]).toContain("has no parent");
            expect(errors[1]).toContain("ranking-top");
            expect(errors[1]).toContain("has no parent");
        });

        it("rejects a tree mixing legacy and new handlers", () => {
            const { router, interactions } = createRouter();

            interactions.chatInput.set("pool", createLegacyCommand("pool"));
            addSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                new PoolInfoSubcommand(),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("legacy"),
            ]);
        });

        it("rejects a legacy subcommand or group inside a new command", () => {
            const { router } = createRouter();

            addChatInput(router, "pool", new PoolCommand());
            router.addLegacy({
                kind: InteractionKind.SubcommandGroup,
                command: "pool",
                key: "pool-leaderboard",
                module: createLegacySubcommand(),
            });
            router.addLegacy({
                kind: InteractionKind.Subcommand,
                command: "pool",
                groupKey: null,
                key: "pool-info",
                module: createLegacySubcommand(),
            });

            const errors = Array.from(router.validate());

            expect(errors).toHaveLength(3);
            expect(errors[0]).toContain("pool-leaderboard");
            expect(errors[0]).toContain("legacy");
            expect(errors[1]).toContain("pool-info");
        });

        it("rejects a new command whose autocomplete tree is legacy, and the other way round", () => {
            const { router, interactions, bot } = createRouter();
            const autocompleteRouter = new AutocompleteRouter(bot);

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", { run: async () => undefined }),
            );
            interactions.autocomplete.set(
                "pool",
                createLegacyAutocomplete("pool"),
            );

            interactions.chatInput.set(
                "ranking",
                createLegacyCommand("ranking"),
            );
            addAutocomplete(autocompleteRouter, "ranking", {
                run: async () => undefined,
            });

            const errors = Array.from(
                router.validateAgainst([autocompleteRouter]),
            );

            expect(errors).toHaveLength(2);
            expect(errors[0]).toContain('"pool"');
            expect(errors[0]).toContain("autocomplete");
            expect(errors[1]).toContain('"ranking"');
            expect(errors[1]).toContain("autocomplete");
        });

        it("rejects a name that both a legacy handler and a new one register", () => {
            const { router, interactions } = createRouter();

            interactions.chatInput.set("pool", createLegacyCommand("pool"));
            addChatInput(router, "pool", new PoolCommand());

            expect(Array.from(router.validate())).toEqual(
                expect.arrayContaining([
                    expect.stringMatching(/"pool".*legacy/),
                ]),
            );
        });

        it("rejects a command with subcommands that also defines run", () => {
            const { router } = createRouter();

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", { run: async () => undefined }),
            );
            addSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                new PoolInfoSubcommand(),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("run"),
            ]);
        });

        it("rejects a command that has neither run nor subcommands", () => {
            const { router } = createRouter();

            addChatInput(router, "pool", createChatInputHandler("pool"));

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("neither"),
            ]);
        });

        it("rejects a command with subcommands whose builder also has options", () => {
            const { router } = createRouter();

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", {
                    data: new SlashCommandBuilder()
                        .setName("pool")
                        .setDescription("Command.")
                        .addStringOption((option) =>
                            option.setName("text").setDescription("Text."),
                        ),
                }),
            );
            addSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                new PoolInfoSubcommand(),
            );

            expect(Array.from(router.validate())).toEqual([
                expect.stringContaining("options"),
            ]);
        });
    });

    describe("resolve", () => {
        it("returns nothing for a command no handler is registered for", () => {
            const { router } = createRouter();

            registerPoolTree(router);

            expect(
                router.resolve(createFakeChatInput({ commandName: "x" })),
            ).toBeUndefined();
        });

        it("does not route interactions of other kinds", () => {
            const { router } = createRouter();

            expect(
                router.canRoute(createFakeChatInput({ commandName: "pool" })),
            ).toBe(true);
            expect(
                router.canRoute(createFakeButton({ customId: "pool" })),
            ).toBe(false);
            expect(
                router.resolve(createFakeButton({ customId: "pool" })),
            ).toBeUndefined();
        });

        it("returns nothing for a subcommand or group the new command does not have", () => {
            const { router } = createRouter();

            registerPoolTree(router);

            expect(
                router.resolve(
                    createFakeChatInput({
                        commandName: "pool",
                        subcommand: "missing",
                    }),
                ),
            ).toBeUndefined();
            expect(
                router.resolve(
                    createFakeChatInput({
                        commandName: "pool",
                        group: "missing",
                        subcommand: "view",
                    }),
                ),
            ).toBeUndefined();
            expect(
                router.resolve(createFakeChatInput({ commandName: "pool" })),
            ).toBeUndefined();
        });

        it("merges meta: max cooldown, any ephemeral, all instantDefer", () => {
            const { router } = createRouter();

            registerPoolTree(router);

            const target = router.resolve(
                createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                }),
            );

            expect(target).toMatchObject({
                kind: InteractionKind.ChatInput,
                logName: "pool",
                cooldownSeconds: 10,
                replyEphemeral: true,
                instantDeferInDebug: false,
                group: "pool-leaderboard",
                subcommand: "pool-leaderboard-view",
            });
        });

        it("defaults to no cooldown, public replies and instant defer", () => {
            const { router } = createRouter();

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", { run: async () => undefined }),
            );

            const target = router.resolve(
                createFakeChatInput({ commandName: "pool" }),
            );

            expect(target).toMatchObject({
                cooldownSeconds: 0,
                replyEphemeral: false,
                instantDeferInDebug: true,
            });
            expect(target?.group).toBeUndefined();
            expect(target?.subcommand).toBeUndefined();
            expect(target?.topLevelPermissions).toBeUndefined();
        });

        it("returns the top-level permissions of the command only", () => {
            const { router } = createRouter();
            const permissions: Permission[] = ["ManageGuild"];

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", {
                    meta: { permissions },
                    run: async () => undefined,
                }),
            );
            addChatInput(
                router,
                "ranking",
                createChatInputHandler("ranking", {
                    run: async () => undefined,
                }),
            );

            const target = router.resolve(
                createFakeChatInput({ commandName: "pool" }),
            );

            expect(target?.topLevelPermissions).toEqual(["ManageGuild"]);
        });

        it("runs the chain in order: parent, group, subcommand", async () => {
            const { router } = createRouter();

            registerPoolTree(router);

            const interaction = createFakeChatInput({
                commandName: "pool",
                group: "leaderboard",
                subcommand: "view",
            });

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction));

            expect(calls).toEqual([
                "pool.beforeSubcommand",
                "leaderboard.beforeSubcommand",
                "view.run",
            ]);
        });

        it("runs a subcommand outside a group without the group's hook", async () => {
            const { router } = createRouter();

            registerPoolTree(router);

            const interaction = createFakeChatInput({
                commandName: "pool",
                subcommand: "info",
            });

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction));

            expect(calls).toEqual(["pool.beforeSubcommand", "info.run"]);
        });

        it("runs a command that has no subcommands through its own run", async () => {
            const { router } = createRouter();
            const run = vi.fn(async () => undefined);
            const interaction = createFakeChatInput({ commandName: "pool" });

            addChatInput(
                router,
                "pool",
                createChatInputHandler("pool", { run }),
            );

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction, "es"));

            expect(run).toHaveBeenCalledExactlyOnceWith({
                interaction,
                language: "es",
            });
        });

        it("runs a subcommand with its interaction and the language", async () => {
            const { router } = createRouter();
            const run = vi.fn(async () => undefined);
            const interaction = createFakeChatInput({
                commandName: "pool",
                subcommand: "info",
            });

            addChatInput(router, "pool", createChatInputHandler("pool"));
            addSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                createSubcommandHandler("info", {}, run),
            );

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction, "id"));

            expect(run).toHaveBeenCalledExactlyOnceWith({
                interaction,
                language: "id",
            });
        });

        it("passes the context to the command's and the group's beforeSubcommand", async () => {
            const { router } = createRouter();
            const commandHook = vi.fn(async () => true);
            const groupHook = vi.fn(async () => true);
            const interaction = createFakeChatInput({
                commandName: "pool",
                group: "leaderboard",
                subcommand: "view",
            });

            addChatInput(router, "pool", {
                ...createChatInputHandler("pool"),
                beforeSubcommand: commandHook,
            });
            addSubcommandGroup(router, "pool", "pool-leaderboard", {
                ...createGroupHandler("leaderboard"),
                beforeSubcommand: groupHook,
            });
            addSubcommand(
                router,
                "pool",
                "pool-leaderboard",
                "pool-leaderboard-view",
                createSubcommandHandler("view"),
            );

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction, "id"));

            expect(commandHook).toHaveBeenCalledExactlyOnceWith({
                interaction,
                language: "id",
            });
            expect(groupHook).toHaveBeenCalledExactlyOnceWith({
                interaction,
                language: "id",
            });
        });

        it("new chain stops when beforeSubcommand returns false", async () => {
            const { router } = createRouter();

            registerPoolTree(router);

            const interaction = createFakeChatInput({
                commandName: "pool",
                group: "leaderboard",
                subcommand: "view",
            });

            allow.parent = false;

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction));

            expect(calls).toEqual(["pool.beforeSubcommand"]);

            calls.length = 0;
            allow.parent = true;
            allow.group = false;

            await router
                .resolve(interaction)
                ?.run(createFakeHandlerContext(interaction));

            expect(calls).toEqual([
                "pool.beforeSubcommand",
                "leaderboard.beforeSubcommand",
            ]);
        });

        describe("when a subcommand or group requires permissions", () => {
            function buildExpectedRejection(
                permissions: Permission[],
                language: Language = "en",
            ) {
                const i18n = new I18nService();

                return new MessageFormatter(buildTestConfig()).formatReject(
                    `${i18n.translate(
                        language,
                        "interactionPipeline:noPermissionToExecuteCommand",
                    )} ${i18n.translate(
                        language,
                        "interactionPipeline:requiredPermissions",
                        {
                            permissions:
                                PermissionHelper.getPermissionString(
                                    permissions,
                                ),
                        },
                    )}`,
                );
            }

            function registerGuardedTree(
                router: ChatInputRouter,
                guards: { group?: Permission[]; subcommand?: Permission[] },
            ) {
                addChatInput(router, "pool", new PoolCommand());
                addSubcommandGroup(
                    router,
                    "pool",
                    "pool-leaderboard",
                    createGroupHandler("leaderboard", {
                        permissions: guards.group,
                    }),
                );
                addSubcommand(
                    router,
                    "pool",
                    "pool-leaderboard",
                    "pool-leaderboard-view",
                    createSubcommandHandler(
                        "view",
                        { permissions: guards.subcommand },
                        async () => {
                            calls.push("view.run");
                        },
                    ),
                );
            }

            it("rejects privately when the group's permissions are missing", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, { group: ["ManageGuild"] });

                const interaction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                });

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction));

                expect(interaction.ephemeral).toBe(true);
                expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
                    interaction,
                    { content: buildExpectedRejection(["ManageGuild"]) },
                );
                expect(calls).toEqual(["pool.beforeSubcommand"]);
            });

            it("rejects privately when the subcommand's permissions are missing", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, {
                    subcommand: ["ManageMessages", "KickMembers"],
                });

                const interaction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                });

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction));

                expect(interaction.ephemeral).toBe(true);
                expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
                    interaction,
                    {
                        content: buildExpectedRejection([
                            "ManageMessages",
                            "KickMembers",
                        ]),
                    },
                );
                expect(calls).toEqual(["pool.beforeSubcommand"]);
            });

            it("rejects with the pipeline wording in English", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, { subcommand: ["ManageGuild"] });

                const interaction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                });

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction));

                expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
                    interaction,
                    {
                        content: new MessageFormatter(
                            buildTestConfig(),
                        ).formatReject(
                            "I'm sorry, you do not have the permission to execute this command. You need these permissions: " +
                                PermissionHelper.getPermissionString([
                                    "ManageGuild",
                                ]),
                        ),
                    },
                );
            });

            it("rejects in Korean with the Korean strings", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, { subcommand: ["ManageGuild"] });

                const interaction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                });

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction, "kr"));

                expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
                    interaction,
                    {
                        content: new MessageFormatter(
                            buildTestConfig(),
                        ).formatReject(
                            "죄송해요, 이 명령어를 실행할 권한이 없어요. 이 권한들이 필요해요: " +
                                PermissionHelper.getPermissionString([
                                    "ManageGuild",
                                ]),
                        ),
                    },
                );
            });

            it("rejects in the language of the context", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, { subcommand: ["ManageGuild"] });

                // The test only means something if the two languages differ.
                expect(buildExpectedRejection(["ManageGuild"], "es")).not.toBe(
                    buildExpectedRejection(["ManageGuild"], "en"),
                );

                const interaction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                });

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction, "es"));

                expect(responder.reply).toHaveBeenCalledExactlyOnceWith(
                    interaction,
                    { content: buildExpectedRejection(["ManageGuild"], "es") },
                );
            });

            it("runs the subcommand when the member has the permissions", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, {
                    group: ["ManageGuild"],
                    subcommand: ["ManageMessages"],
                });

                const interaction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                    memberPermissions: ["ManageGuild", "ManageMessages"],
                });

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction));

                expect(responder.reply).not.toHaveBeenCalled();
                expect(calls).toEqual(["pool.beforeSubcommand", "view.run"]);
            });

            it("lets a bot owner through a BotOwner subcommand", async () => {
                const { router, responder } = createRouter();

                registerGuardedTree(router, { subcommand: ["BotOwner"] });

                const owner = createFakeUser({ id: Config.botOwners[0] });
                const ownerInteraction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                    user: owner,
                });
                const otherInteraction = createFakeChatInput({
                    commandName: "pool",
                    group: "leaderboard",
                    subcommand: "view",
                });

                await router
                    .resolve(ownerInteraction)
                    ?.run(createFakeHandlerContext(ownerInteraction));

                expect(calls.at(-1)).toBe("view.run");
                expect(responder.reply).not.toHaveBeenCalled();

                await router
                    .resolve(otherInteraction)
                    ?.run(createFakeHandlerContext(otherInteraction));

                expect(responder.reply).toHaveBeenCalledOnce();
            });
        });

        it("throws when run with an interaction of another kind", async () => {
            const { router } = createRouter();

            registerPoolTree(router);

            const target = router.resolve(
                createFakeChatInput({
                    commandName: "pool",
                    subcommand: "info",
                }),
            );

            await expect(
                target?.run(
                    createFakeHandlerContext(
                        createFakeButton({ customId: "pool" }),
                    ),
                ),
            ).rejects.toThrow(TypeError);
        });

        describe("for legacy handlers", () => {
            it("reads the chain the way the legacy helpers do", () => {
                const { router, interactions } = createRouter();
                const command = createLegacyCommand("pool", {
                    cooldown: 2,
                    permissions: ["ManageGuild"],
                });

                command.subcommandGroups.set(
                    "pool-leaderboard",
                    createLegacySubcommand({
                        cooldown: 12,
                        replyEphemeral: true,
                    }),
                );
                command.subcommands.set(
                    "pool-leaderboard-view",
                    createLegacySubcommand({
                        cooldown: 5,
                        instantDeferInDebug: false,
                    }),
                );
                interactions.chatInput.set("pool", command);

                const target = router.resolve(
                    createFakeChatInput({
                        commandName: "pool",
                        group: "leaderboard",
                        subcommand: "view",
                    }),
                );

                expect(target).toMatchObject({
                    kind: InteractionKind.ChatInput,
                    logName: "pool",
                    cooldownSeconds: 12,
                    replyEphemeral: true,
                    instantDeferInDebug: false,
                    topLevelPermissions: ["ManageGuild"],
                    group: "pool-leaderboard",
                    subcommand: "pool-leaderboard-view",
                });
            });

            it("ignores a group or subcommand the legacy command does not have", () => {
                const { router, interactions } = createRouter();

                interactions.chatInput.set(
                    "pool",
                    createLegacyCommand("pool", { cooldown: 2 }),
                );

                const target = router.resolve(
                    createFakeChatInput({
                        commandName: "pool",
                        group: "leaderboard",
                        subcommand: "view",
                    }),
                );

                expect(target).toMatchObject({ cooldownSeconds: 2 });
                expect(target?.group).toBeUndefined();
                expect(target?.subcommand).toBeUndefined();
            });

            it("runs the command with the bot", async () => {
                const { router, interactions, bot } = createRouter();
                const command = createLegacyCommand("pool");
                const interaction = createFakeChatInput({
                    commandName: "pool",
                });

                interactions.chatInput.set("pool", command);

                await router
                    .resolve(interaction)
                    ?.run(createFakeHandlerContext(interaction));

                expect(command.run).toHaveBeenCalledExactlyOnceWith(
                    bot,
                    interaction,
                );
            });
        });
    });

    describe("getApplicationCommandJSON", () => {
        const defaults = {
            default_member_permissions: null,
            contexts: [
                InteractionContextType.Guild,
                InteractionContextType.BotDM,
                InteractionContextType.PrivateChannel,
            ],
            integration_types: [
                ApplicationIntegrationType.GuildInstall,
                ApplicationIntegrationType.UserInstall,
            ],
        };

        it("assembles subcommand builders into the parent JSON", () => {
            const { router } = createRouter();

            registerPoolTree(router);

            const reference = new SlashCommandBuilder()
                .setName("pool")
                .setDescription("Pool.")
                .addSubcommandGroup((group) =>
                    group
                        .setName("leaderboard")
                        .setDescription("Leaderboard.")
                        .addSubcommand((subcommand) =>
                            subcommand
                                .setName("view")
                                .setDescription("View.")
                                .addStringOption((option) =>
                                    option
                                        .setName("player")
                                        .setDescription("The player."),
                                ),
                        ),
                )
                .addSubcommand((subcommand) =>
                    subcommand.setName("info").setDescription("Info."),
                );

            expect(
                router.getApplicationCommandJSON(
                    "pool",
                    ApplicationCommandType.ChatInput,
                ),
            ).toEqual({ ...reference.toJSON(), ...defaults });
        });

        it("keeps the builder JSON of a command without subcommands", () => {
            const { router } = createRouter();

            addChatInput(
                router,
                "ping",
                createChatInputHandler("ping", {
                    run: async () => undefined,
                    data: new SlashCommandBuilder()
                        .setName("ping")
                        .setDescription("Ping.")
                        .setContexts([InteractionContextType.Guild])
                        .setIntegrationTypes([
                            ApplicationIntegrationType.UserInstall,
                        ])
                        .addBooleanOption((option) =>
                            option.setName("loud").setDescription("Loud."),
                        ),
                }),
            );

            const json = router.getApplicationCommandJSON(
                "ping",
                ApplicationCommandType.ChatInput,
            );

            expect(json).toEqual({
                name: "ping",
                description: "Ping.",
                type: ApplicationCommandType.ChatInput,
                options: [
                    {
                        type: ApplicationCommandOptionType.Boolean,
                        name: "loud",
                        description: "Loud.",
                        required: false,
                    },
                ],
                default_member_permissions: null,
                contexts: [InteractionContextType.Guild],
                integration_types: [ApplicationIntegrationType.UserInstall],
            });
        });

        describe("default member permissions", () => {
            function buildJSON(
                permissions: Permission[] | undefined,
                integrationTypes?: ApplicationIntegrationType[],
            ) {
                const { router } = createRouter();
                const data = new SlashCommandBuilder()
                    .setName("ping")
                    .setDescription("Ping.");

                if (integrationTypes) {
                    data.setIntegrationTypes(integrationTypes);
                }

                addChatInput(
                    router,
                    "ping",
                    createChatInputHandler("ping", {
                        data,
                        meta: { permissions },
                        run: async () => undefined,
                    }),
                );

                return router.getApplicationCommandJSON(
                    "ping",
                    ApplicationCommandType.ChatInput,
                );
            }

            const guildInstall = [ApplicationIntegrationType.GuildInstall];

            it("derives them from the permissions of a guild-installable command", () => {
                expect(
                    buildJSON(["ManageGuild", "KickMembers"], guildInstall),
                ).toHaveProperty(
                    "default_member_permissions",
                    (
                        PermissionsBitField.Flags.ManageGuild |
                        PermissionsBitField.Flags.KickMembers
                    ).toString(),
                );
            });

            it("requires administrator for a bot owner command", () => {
                expect(buildJSON(["BotOwner"], guildInstall)).toHaveProperty(
                    "default_member_permissions",
                    PermissionsBitField.Flags.Administrator.toString(),
                );
            });

            it("sets none for a special command", () => {
                expect(buildJSON(["Special"], guildInstall)).toHaveProperty(
                    "default_member_permissions",
                    null,
                );
            });

            it("sets none when the command is not explicitly guild-installable", () => {
                expect(buildJSON(["ManageGuild"])).toHaveProperty(
                    "default_member_permissions",
                    null,
                );
                expect(
                    buildJSON(
                        ["ManageGuild"],
                        [ApplicationIntegrationType.UserInstall],
                    ),
                ).toHaveProperty("default_member_permissions", null);
            });

            it("sets none for a command without permissions", () => {
                expect(buildJSON(undefined, guildInstall)).toHaveProperty(
                    "default_member_permissions",
                    null,
                );
            });
        });

        it("returns nothing for legacy commands and unknown names", () => {
            const { router, interactions } = createRouter();

            interactions.chatInput.set("legacy", createLegacyCommand("legacy"));
            registerPoolTree(router);

            expect(
                router.getApplicationCommandJSON(
                    "legacy",
                    ApplicationCommandType.ChatInput,
                ),
            ).toBeUndefined();
            expect(
                router.getApplicationCommandJSON(
                    "missing",
                    ApplicationCommandType.ChatInput,
                ),
            ).toBeUndefined();
            expect(
                router.getApplicationCommandJSON(
                    "pool",
                    ApplicationCommandType.User,
                ),
            ).toBeUndefined();
            expect(
                router.getApplicationCommandJSON(
                    "pool",
                    ApplicationCommandType.PrimaryEntryPoint,
                ),
            ).toBeUndefined();
        });
    });

    describe("projectIntoLegacy", () => {
        it("adds descriptors of new commands that the legacy readers can use", async () => {
            const { router, interactions, bot } = createRouter();

            addChatInput(router, "pool", {
                ...new PoolCommand(),
                data: new SlashCommandBuilder()
                    .setName("pool")
                    .setDescription("Pool.")
                    .setContexts([InteractionContextType.Guild])
                    .setIntegrationTypes([
                        ApplicationIntegrationType.GuildInstall,
                    ]),
                meta: {
                    category: CommandCategory.tools,
                    examples: [{ command: "pool", description: "Shows." }],
                    permissions: ["ManageGuild"],
                    cooldown: 3,
                    replyEphemeral: true,
                    instantDeferInDebug: false,
                },
            });
            addSubcommandGroup(
                router,
                "pool",
                "pool-leaderboard",
                new PoolLeaderboardGroup(),
            );
            addSubcommand(
                router,
                "pool",
                "pool-leaderboard",
                "pool-leaderboard-view",
                new PoolLeaderboardViewSubcommand(),
            );
            addSubcommand(
                router,
                "pool",
                null,
                "pool-info",
                new PoolInfoSubcommand(),
            );

            router.projectIntoLegacy(bot);

            const entry = interactions.chatInput.get("pool");

            expect(entry).toBeDefined();
            expect(entry?.category).toBe(CommandCategory.tools);
            expect(entry?.config).toMatchObject({
                name: "pool",
                description: "Pool.",
                example: [{ command: "pool", description: "Shows." }],
                permissions: ["ManageGuild"],
                contexts: [InteractionContextType.Guild],
                integrationTypes: [ApplicationIntegrationType.GuildInstall],
                cooldown: 3,
                replyEphemeral: true,
                instantDeferInDebug: false,
            });
            expect(entry?.config.options).toEqual([
                {
                    type: ApplicationCommandOptionType.SubcommandGroup,
                    name: "leaderboard",
                    description: "Leaderboard.",
                    options: [
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "view",
                            description: "View.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.String,
                                    name: "player",
                                    description: "The player.",
                                    required: false,
                                },
                            ],
                        },
                    ],
                },
                {
                    type: ApplicationCommandOptionType.Subcommand,
                    name: "info",
                    description: "Info.",
                    options: [],
                },
            ]);
            expect(entry?.subcommands.size).toBe(0);
            expect(entry?.subcommandGroups.size).toBe(0);
        });

        it("maps every option type that a command can have", () => {
            const { router, interactions, bot } = createRouter();

            addChatInput(
                router,
                "kitchen",
                createChatInputHandler("kitchen", {
                    run: async () => undefined,
                    data: new SlashCommandBuilder()
                        .setName("kitchen")
                        .setDescription("Kitchen.")
                        .addStringOption((option) =>
                            option
                                .setName("text")
                                .setDescription("Text.")
                                .setRequired(true),
                        )
                        .addIntegerOption((option) =>
                            option.setName("whole").setDescription("Whole."),
                        )
                        .addNumberOption((option) =>
                            option
                                .setName("decimal")
                                .setDescription("Decimal."),
                        )
                        .addBooleanOption((option) =>
                            option.setName("flag").setDescription("Flag."),
                        )
                        .addUserOption((option) =>
                            option.setName("who").setDescription("Who."),
                        )
                        .addChannelOption((option) =>
                            option.setName("where").setDescription("Where."),
                        )
                        .addRoleOption((option) =>
                            option.setName("role").setDescription("Role."),
                        )
                        .addMentionableOption((option) =>
                            option.setName("any").setDescription("Any."),
                        )
                        .addAttachmentOption((option) =>
                            option.setName("file").setDescription("File."),
                        ),
                }),
            );

            router.projectIntoLegacy(bot);

            expect(
                interactions.chatInput
                    .get("kitchen")
                    ?.config.options.map((option) => [
                        option.type,
                        option.name,
                        "required" in option ? option.required : undefined,
                    ]),
            ).toEqual([
                [ApplicationCommandOptionType.String, "text", true],
                [ApplicationCommandOptionType.Integer, "whole", false],
                [ApplicationCommandOptionType.Number, "decimal", false],
                [ApplicationCommandOptionType.Boolean, "flag", false],
                [ApplicationCommandOptionType.User, "who", false],
                [ApplicationCommandOptionType.Channel, "where", false],
                [ApplicationCommandOptionType.Role, "role", false],
                [ApplicationCommandOptionType.Mentionable, "any", false],
                [ApplicationCommandOptionType.Attachment, "file", false],
            ]);
        });

        it("makes the descriptor refuse to run and name the command", async () => {
            const { router, interactions, bot } = createRouter();

            registerPoolTree(router);
            router.projectIntoLegacy(bot);

            const run = interactions.chatInput.get("pool")?.run;

            expect(run).toBeDefined();
            await expect(Reflect.apply(run!, undefined, [])).rejects.toThrow(
                /"pool".*pipeline/,
            );
        });

        it("sorts the commands by name, as the loader does", () => {
            const { router, interactions, bot } = createRouter();

            interactions.chatInput.set("zeta", createLegacyCommand("zeta"));
            interactions.chatInput.set("alpha", createLegacyCommand("alpha"));
            addChatInput(
                router,
                "mid",
                createChatInputHandler("mid", { run: async () => undefined }),
            );
            addChatInput(
                router,
                "beta",
                createChatInputHandler("beta", { run: async () => undefined }),
            );

            router.projectIntoLegacy(bot);

            expect([...interactions.chatInput.keys()]).toEqual([
                "alpha",
                "beta",
                "mid",
                "zeta",
            ]);
        });

        it("does not count its own descriptors as legacy handlers", () => {
            const { router, bot } = createRouter();

            registerPoolTree(router);
            router.projectIntoLegacy(bot);

            expect(Array.from(router.validate())).toEqual([]);
        });
    });
});
