import {
    createFakeApiMember,
    createFakeAutocomplete,
    createFakeButton,
    createFakeChannel,
    createFakeChatInput,
    createFakeGuild,
    createFakeMember,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeModal,
    createFakeRole,
    createFakeStringSelectMenu,
    createFakeUser,
    createFakeUserContextMenu,
} from "@test/fakes";
import {
    ApplicationCommandOptionType,
    ChannelType,
    Collection,
    DiscordjsErrorCodes,
    Locale,
    ModalBuilder,
    PermissionsBitField,
} from "discord.js";
import { describe, expect, it, vi } from "vitest";

describe("fake interactions", () => {
    describe("strictness", () => {
        it("throws on unexpected property access", () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            expect(() => interaction.client).toThrow(
                'Fake interaction: unexpected access to "client"',
            );
        });

        it("allows await and symbol access", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            expect(await Promise.resolve(interaction)).toBe(interaction);
            expect(() =>
                Object.prototype.toString.call(interaction),
            ).not.toThrow();
            expect(() => Object.keys(interaction)).not.toThrow();
            expect(() =>
                Reflect.get(interaction, Symbol.toPrimitive),
            ).not.toThrow();
        });

        it("fails assertions with an assertion error, not a proxy error", () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            const failures = [
                () => expect(interaction).toEqual({}),
                () => expect(interaction).toBe({}),
                () => expect(interaction).toStrictEqual({}),
                () =>
                    expect({ nested: [interaction] }).toMatchObject({
                        nested: [],
                    }),
            ].map((assertion) => {
                try {
                    assertion();
                } catch (error) {
                    return error instanceof Error
                        ? error
                        : new Error(String(error));
                }

                return new Error("The assertion did not fail");
            });

            for (const failure of failures) {
                expect(failure.name).toBe("AssertionError");
                expect(failure.message).not.toContain("Fake interaction");
            }
        });
    });

    describe("defaults", () => {
        it("describes a guild text interaction by a default user", () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            expect(interaction.commandName).toBe("ping");
            expect(interaction.user.id).toBe("user");
            expect(interaction.guildId).toBe("guild");
            expect(interaction.locale).toBe(Locale.EnglishUS);
            expect(interaction.channel?.type).toBe(ChannelType.GuildText);
            expect(interaction.channelId).toBe(interaction.channel?.id);
            expect(interaction.member?.user.id).toBe("user");
            expect(interaction.deferred).toBe(false);
            expect(interaction.replied).toBe(false);
            expect(interaction.ephemeral).toBeNull();
        });

        it("has no member and a DM channel outside guilds", () => {
            const interaction = createFakeChatInput({
                commandName: "ping",
                guildId: null,
            });

            expect(interaction.member).toBeNull();
            expect(interaction.guild).toBeNull();
            expect(interaction.channel?.type).toBe(ChannelType.DM);
            expect(interaction.memberPermissions).toBeNull();
        });

        it("derives channelId from the channel", () => {
            expect(
                createFakeChatInput({
                    commandName: "ping",
                    channel: createFakeChannel({ id: "c1" }),
                }).channelId,
            ).toBe("c1");

            expect(
                createFakeChatInput({ commandName: "ping", channel: null })
                    .channelId,
            ).toBeNull();
        });

        it("honors the given user, member, locale and channel", () => {
            const user = createFakeUser({ id: "u1" });
            const member = createFakeMember({ user });
            const channel = createFakeChannel({ type: ChannelType.GuildVoice });

            const interaction = createFakeChatInput({
                commandName: "ping",
                user,
                member,
                channel,
                locale: Locale.Korean,
            });

            expect(interaction.user).toBe(user);
            expect(interaction.member).toBe(member);
            expect(interaction.channel).toBe(channel);
            expect(interaction.locale).toBe(Locale.Korean);
        });

        it("exposes member permissions as a bit field", () => {
            const interaction = createFakeChatInput({
                commandName: "ping",
                memberPermissions: ["ManageGuild"],
            });

            expect(interaction.memberPermissions).toBeInstanceOf(
                PermissionsBitField,
            );
            expect(interaction.memberPermissions?.has("ManageGuild")).toBe(
                true,
            );
            expect(interaction.memberPermissions?.has("BanMembers")).toBe(
                false,
            );
        });
    });

    describe("inGuild", () => {
        it("reflects guildId", () => {
            expect(
                createFakeChatInput({
                    commandName: "ping",
                    guildId: "g1",
                }).inGuild(),
            ).toBe(true);

            expect(
                createFakeChatInput({
                    commandName: "ping",
                    guildId: null,
                }).inGuild(),
            ).toBe(false);
        });

        it("reports a cached guild only when there is one", () => {
            expect(
                createFakeChatInput({ commandName: "ping" }).inCachedGuild(),
            ).toBe(true);

            expect(
                createFakeChatInput({
                    commandName: "ping",
                    guildId: null,
                }).inCachedGuild(),
            ).toBe(false);
        });

        it("reports an uncached guild when the guild or the member is missing", () => {
            expect(
                createFakeChatInput({
                    commandName: "ping",
                    guild: null,
                    member: createFakeApiMember(),
                }).inCachedGuild(),
            ).toBe(false);

            expect(
                createFakeChatInput({
                    commandName: "ping",
                    member: null,
                }).inCachedGuild(),
            ).toBe(false);
        });

        it("uses the given guild", () => {
            const guild = createFakeGuild({ id: "g2" });

            expect(
                createFakeChatInput({
                    commandName: "ping",
                    guildId: "g2",
                    guild,
                }).guild,
            ).toBe(guild);
        });
    });

    describe("responses", () => {
        it("reply marks the interaction replied", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            const response = await interaction.reply({ content: "hi" });

            expect(interaction.replied).toBe(true);
            expect(interaction.deferred).toBe(false);
            expect(response).toEqual({ resource: { message: {} } });
            expect(interaction.reply).toHaveBeenCalledWith({ content: "hi" });
        });

        it("deferReply marks the interaction deferred", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            await interaction.deferReply();

            expect(interaction.deferred).toBe(true);
            expect(interaction.replied).toBe(false);
        });

        it("resolves editReply, deleteReply and showModal", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            await interaction.reply("hi");

            await expect(interaction.editReply("x")).resolves.toBeDefined();
            await expect(interaction.deleteReply()).resolves.toBeUndefined();
            expect(interaction.editReply).toHaveBeenCalledOnce();
            expect(interaction.deleteReply).toHaveBeenCalledOnce();
            expect(typeof interaction.showModal).toBe("function");
        });

        it("allows deferred and replied to be assigned", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            interaction.deferred = true;

            expect(interaction.deferred).toBe(true);
            await expect(interaction.editReply("x")).resolves.toBeDefined();
            expect(interaction.replied).toBe(true);

            interaction.replied = false;

            expect(interaction.replied).toBe(false);
        });

        it("rejects a second reply with AlreadyReplied", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            await interaction.reply("a");

            await expect(interaction.reply("b")).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionAlreadyReplied,
            });
            await expect(interaction.deferReply()).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionAlreadyReplied,
            });
            await expect(
                interaction.showModal(new ModalBuilder()),
            ).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionAlreadyReplied,
            });
        });

        it("rejects a reply after deferReply", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            await interaction.deferReply();

            await expect(interaction.reply("a")).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionAlreadyReplied,
            });
        });

        it("rejects editReply and deleteReply before any response", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            await expect(interaction.editReply("a")).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionNotReplied,
            });
            await expect(interaction.deleteReply()).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionNotReplied,
            });
        });

        it("resolves editReply after deferReply and marks it replied", async () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            await interaction.deferReply();
            await interaction.editReply("a");

            expect(interaction.replied).toBe(true);
            expect(interaction.deferred).toBe(true);
            await expect(interaction.deleteReply()).resolves.toBeUndefined();
        });

        it("showModal marks the interaction replied", async () => {
            const interaction = createFakeButton({ customId: "b" });

            await interaction.showModal(new ModalBuilder());

            expect(interaction.replied).toBe(true);
        });

        // Vitest's mockReset restores the implementation passed to vi.fn.
        const created = createFakeChatInput({ commandName: "ping" });
        const createdForDefer = createFakeChatInput({ commandName: "ping" });

        it("keeps responses working after vi.resetAllMocks()", async () => {
            vi.resetAllMocks();

            await expect(created.reply("hi")).resolves.toEqual({
                resource: { message: {} },
            });
            expect(created.replied).toBe(true);

            await expect(created.editReply("x")).resolves.toBeDefined();

            await expect(createdForDefer.deferReply()).resolves.toBeDefined();
            expect(createdForDefer.deferred).toBe(true);
        });
    });

    describe("chat input options", () => {
        const user = createFakeUser({ id: "target" });

        const interaction = () =>
            createFakeChatInput({
                commandName: "booster",
                group: "group",
                subcommand: "color",
                options: {
                    type: "solid",
                    count: 3,
                    ratio: 1.5,
                    flag: true,
                    target: user,
                    absent: null,
                },
            });

        it("reads typed option values", () => {
            const { options } = interaction();

            expect(options.getString("type")).toBe("solid");
            expect(options.getInteger("count")).toBe(3);
            expect(options.getNumber("ratio")).toBe(1.5);
            expect(options.getBoolean("flag")).toBe(true);
            expect(options.getUser("target")).toBe(user);
        });

        it("reads channel and role option values, and describes them in the data", () => {
            const channel = createFakeChannel({ id: "c1", name: "lounge" });
            const role = createFakeRole({ id: "r1", name: "Admin" });

            const { options } = createFakeChatInput({
                commandName: "ping",
                options: { where: channel, rank: role, who: user },
            });

            expect(options.getChannel("where")).toBe(channel);
            expect(options.getRole("rank")).toBe(role);
            expect(options.getUser("who")).toBe(user);
            expect(options.data).toEqual([
                {
                    name: "where",
                    type: ApplicationCommandOptionType.Channel,
                    channel,
                    value: "c1",
                },
                {
                    name: "rank",
                    type: ApplicationCommandOptionType.Role,
                    role,
                    value: "r1",
                },
                {
                    name: "who",
                    type: ApplicationCommandOptionType.User,
                    user,
                    value: "target",
                },
            ]);
            expect(() => options.getRole("where")).toThrow(
                'Option "where" is not a role',
            );
            expect(() => options.getChannel("who")).toThrow(
                'Option "who" is not a channel',
            );
            expect(() => options.getUser("rank")).toThrow(
                'Option "rank" is not a user',
            );
        });

        it("returns null for missing options", () => {
            const { options } = interaction();

            expect(options.getString("nothing")).toBeNull();
            expect(options.getString("absent")).toBeNull();
        });

        it("getString(name, true) throws when missing", () => {
            const { options } = interaction();

            expect(() => options.getString("nothing", true)).toThrow(
                'Required option "nothing" is missing',
            );
            expect(() => options.getString("absent", true)).toThrow(
                'Required option "absent" is missing',
            );
            expect(options.getString("type", true)).toBe("solid");
        });

        it("throws when an option has another type", () => {
            const { options } = interaction();

            expect(() => options.getString("count")).toThrow(
                'Option "count" is not a string',
            );
            expect(() => options.getUser("type")).toThrow(
                'Option "type" is not a user',
            );
        });

        it("reads the subcommand and group", () => {
            const { options } = interaction();

            expect(options.getSubcommand()).toBe("color");
            expect(options.getSubcommand(false)).toBe("color");
            expect(options.getSubcommandGroup()).toBe("group");
            expect(options.getSubcommandGroup(false)).toBe("group");
        });

        it("returns null or throws when there is no subcommand", () => {
            const { options } = createFakeChatInput({ commandName: "ping" });

            expect(options.getSubcommand(false)).toBeNull();
            expect(options.getSubcommandGroup(false)).toBeNull();
            expect(() => options.getSubcommand()).toThrow(
                "No subcommand is present",
            );
            expect(options.getSubcommandGroup()).toBeNull();
            expect(() => options.getSubcommandGroup(true)).toThrow(
                "No subcommand group is present",
            );
        });

        it("nests data under the subcommand and group", () => {
            const { options } = interaction();

            expect(options.data).toHaveLength(1);
            expect(options.data[0]).toMatchObject({
                name: "group",
                type: ApplicationCommandOptionType.SubcommandGroup,
            });
            expect(options.data[0]?.options?.[0]).toMatchObject({
                name: "color",
                type: ApplicationCommandOptionType.Subcommand,
            });
            expect(
                options.data[0]?.options?.[0]?.options?.map((o) => o.name),
            ).toEqual(["type", "count", "ratio", "flag", "target"]);
        });

        it("lists options directly without a subcommand", () => {
            const { options } = createFakeChatInput({
                commandName: "ping",
                options: { a: "x" },
            });

            expect(options.data).toEqual([
                {
                    name: "a",
                    type: ApplicationCommandOptionType.String,
                    value: "x",
                },
            ]);
        });
    });

    describe("kinds", () => {
        it("chat input", () => {
            const interaction = createFakeChatInput({ commandName: "ping" });

            expect(interaction.isChatInputCommand()).toBe(true);
            expect(interaction.isCommand()).toBe(true);
            expect(interaction.isRepliable()).toBe(true);
            expect(interaction.isButton()).toBe(false);
            expect(interaction.isModalSubmit()).toBe(false);
            expect(interaction.isAutocomplete()).toBe(false);
            expect(interaction.isContextMenuCommand()).toBe(false);
        });

        it("button", async () => {
            const interaction = createFakeButton({ customId: "ticket" });

            expect(interaction.customId).toBe("ticket");
            expect(interaction.isButton()).toBe(true);
            expect(interaction.isMessageComponent()).toBe(true);
            expect(interaction.isRepliable()).toBe(true);
            expect(interaction.isChatInputCommand()).toBe(false);
            expect(interaction.isModalSubmit()).toBe(false);

            await interaction.deferUpdate();

            expect(interaction.deferUpdate).toHaveBeenCalledOnce();
            expect(interaction.deferred).toBe(true);
            await expect(interaction.deferUpdate()).rejects.toMatchObject({
                code: DiscordjsErrorCodes.InteractionAlreadyReplied,
            });
        });

        it("string select menu, which is not a button", () => {
            const interaction = createFakeStringSelectMenu({
                customId: "pick",
            });

            expect(interaction.customId).toBe("pick");
            expect(interaction.isStringSelectMenu()).toBe(true);
            expect(interaction.isAnySelectMenu()).toBe(true);
            expect(interaction.isMessageComponent()).toBe(true);
            expect(interaction.isRepliable()).toBe(true);
            expect(interaction.isButton()).toBe(false);
            expect(interaction.isChatInputCommand()).toBe(false);
            expect(interaction.isModalSubmit()).toBe(false);
        });

        it("modal", () => {
            const interaction = createFakeModal({
                customId: "ticket-create",
                fields: { title: "Hello" },
            });

            expect(interaction.customId).toBe("ticket-create");
            expect(interaction.fields.getTextInputValue("title")).toBe("Hello");
            expect(() => interaction.fields.getTextInputValue("nope")).toThrow(
                'Field "nope" is missing',
            );
            expect(interaction.isModalSubmit()).toBe(true);
            expect(interaction.isRepliable()).toBe(true);
            expect(interaction.isButton()).toBe(false);
            expect(interaction.isChatInputCommand()).toBe(false);
        });

        it("user context menu", () => {
            const targetUser = createFakeUser({ id: "t" });
            const interaction = createFakeUserContextMenu({
                commandName: "View Profile",
                targetUser,
            });

            expect(interaction.commandName).toBe("View Profile");
            expect(interaction.targetUser).toBe(targetUser);
            expect(interaction.isUserContextMenuCommand()).toBe(true);
            expect(interaction.isContextMenuCommand()).toBe(true);
            expect(interaction.isCommand()).toBe(true);
            expect(interaction.isMessageContextMenuCommand()).toBe(false);
            expect(interaction.isChatInputCommand()).toBe(false);
        });

        it("message context menu", () => {
            const targetMessage = createFakeMessage({ id: "m" });
            const interaction = createFakeMessageContextMenu({
                commandName: "View Beatmap Leaderboard",
                targetMessage,
            });

            expect(interaction.targetMessage).toBe(targetMessage);
            expect(interaction.isMessageContextMenuCommand()).toBe(true);
            expect(interaction.isContextMenuCommand()).toBe(true);
            expect(interaction.isUserContextMenuCommand()).toBe(false);
            expect(interaction.isChatInputCommand()).toBe(false);
        });

        it("autocomplete", async () => {
            const guild = createFakeGuild({
                emojis: [{ id: "e1", name: "smile" }],
            });
            const interaction = createFakeAutocomplete({
                commandName: "booster",
                subcommand: "icon",
                focused: { name: "emoji", value: "sm" },
                guild,
            });

            expect(interaction.commandName).toBe("booster");
            expect(interaction.options.getFocused(true)).toMatchObject({
                name: "emoji",
                value: "sm",
            });
            expect(interaction.options.getFocused()).toBe("sm");
            expect(interaction.options.getSubcommand(false)).toBe("icon");
            expect(interaction.guild).toBe(guild);
            expect(interaction.isAutocomplete()).toBe(true);
            expect(interaction.isRepliable()).toBe(false);
            expect(interaction.isChatInputCommand()).toBe(false);

            await interaction.respond([{ name: "smile", value: "e1" }]);

            expect(interaction.respond).toHaveBeenCalledWith([
                { name: "smile", value: "e1" },
            ]);
            expect(() => Reflect.get(interaction, "reply")).toThrow(
                'Fake interaction: unexpected access to "reply"',
            );
        });
    });

    it("shares one Collection type with discord.js", () => {
        expect(createFakeMember().roles.cache).toBeInstanceOf(Collection);
    });
});
