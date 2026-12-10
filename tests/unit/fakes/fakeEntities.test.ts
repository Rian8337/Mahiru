import {
    createFakeApiMember,
    createFakeChannel,
    createFakeGuild,
    createFakeMember,
    createFakeMessage,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { ChannelType, Collection, GuildFeature } from "discord.js";
import { describe, expect, it } from "vitest";

describe("createFakeUser", () => {
    it("has commonly read members", () => {
        const user = createFakeUser({ id: "u1", username: "alice" });

        expect(user.id).toBe("u1");
        expect(user.username).toBe("alice");
        expect(user.tag).toBe("alice");
        expect(user.bot).toBe(false);
        expect(user.displayAvatarURL()).toContain("u1");
        expect(user.avatarURL()).toContain("u1");
        expect(user.toString()).toBe("<@u1>");
        expect(`${user}`).toBe("<@u1>");
    });

    it("can be a bot", () => {
        expect(createFakeUser({ bot: true }).bot).toBe(true);
    });
});

describe("createFakeMember", () => {
    it("wraps a user", () => {
        const user = createFakeUser({ id: "u1", username: "alice" });
        const member = createFakeMember({ user, guildId: "g1" });

        expect(member.user).toBe(user);
        expect(member.id).toBe("u1");
        expect(member.displayName).toBe("alice");
        expect(member.displayColor).toBe(0);
        expect(member.premiumSince).toBeNull();
        expect(member.guild.id).toBe("g1");
        expect(member.toString()).toBe("<@u1>");
    });

    it("can have a display color", () => {
        expect(createFakeMember({ displayColor: 0xff0000 }).displayColor).toBe(
            0xff0000,
        );
    });

    it("can be boosting the guild", () => {
        const since = new Date(0);

        expect(createFakeMember({ premiumSince: since }).premiumSince).toBe(
            since,
        );
    });

    it("adds a role, resolving to the member", async () => {
        const member = createFakeMember();
        const role = createFakeRole();

        await expect(member.roles.add(role, "reason")).resolves.toBe(member);
        expect(member.roles.add).toHaveBeenCalledExactlyOnceWith(
            role,
            "reason",
        );
    });

    it("has roles and permissions", () => {
        const member = createFakeMember({ permissions: ["ManageMessages"] });

        expect(member.roles.cache).toBeInstanceOf(Collection);
        expect(member.roles.cache.size).toBe(0);
        expect(member.permissions.has("ManageMessages")).toBe(true);
        expect(member.permissions.has("Administrator")).toBe(false);
    });
});

describe("createFakeApiMember", () => {
    it("is the raw member of a user, without the getters of a guild member", () => {
        const member = createFakeApiMember(createFakeUser({ id: "u1" }));

        expect(member.user.id).toBe("u1");
        expect(member).not.toHaveProperty("displayColor");
    });
});

describe("createFakeMessage", () => {
    it("has content, embeds and an author", () => {
        const message = createFakeMessage({
            id: "m1",
            content: "hello",
            embeds: [{ url: "https://osu.ppy.sh/b/1" }],
        });

        expect(message.id).toBe("m1");
        expect(message.content).toBe("hello");
        expect(message.embeds).toHaveLength(1);
        expect(message.author.id).toBe("user");
    });
});

describe("createFakeGuild", () => {
    it("has an id, features and emojis", () => {
        const guild = createFakeGuild({
            id: "g1",
            features: [GuildFeature.RoleIcons],
            emojis: [{ id: "e1", name: "smile" }],
        });

        expect(guild.id).toBe("g1");
        expect(guild.features).toContain(GuildFeature.RoleIcons);
        expect(guild.emojis.cache.get("e1")?.name).toBe("smile");
    });

    it("has no booster role and no roles by default", async () => {
        const guild = createFakeGuild();

        expect(guild.roles.premiumSubscriberRole).toBeNull();
        await expect(guild.roles.fetch("missing")).resolves.toBeNull();
    });

    it("fetches the roles it was given, and has a booster role", async () => {
        const booster = createFakeRole({ id: "booster", position: 3 });
        const other = createFakeRole({ id: "other" });
        const guild = createFakeGuild({
            roles: [other],
            premiumSubscriberRole: booster,
        });

        expect(guild.roles.premiumSubscriberRole).toBe(booster);
        await expect(guild.roles.fetch("other")).resolves.toBe(other);
    });

    it("creates the role it was given, or a fake one", async () => {
        const created = createFakeRole({ id: "made" });

        await expect(
            createFakeGuild({ createdRole: created }).roles.create({
                name: "x",
            }),
        ).resolves.toBe(created);
        await expect(
            createFakeGuild().roles.create({ name: "x" }),
        ).resolves.toHaveProperty("id", "created-role");
    });

    it("fetches an emoji by id, and rejects for an unknown one", async () => {
        const guild = createFakeGuild({
            emojis: [{ id: "e1", name: "smile" }],
        });

        await expect(guild.emojis.fetch("e1")).resolves.toHaveProperty(
            "name",
            "smile",
        );
        await expect(guild.emojis.fetch("e2")).rejects.toThrow(
            'Unknown emoji "e2"',
        );
    });
});

describe("createFakeRole", () => {
    it("has an id, a name and a position", () => {
        const role = createFakeRole({ id: "r1", name: "Booster", position: 5 });

        expect(role.id).toBe("r1");
        expect(role.name).toBe("Booster");
        expect(role.position).toBe(5);
        expect(role.toString()).toBe("<@&r1>");
    });

    it("edits and deletes, resolving to the role", async () => {
        const role = createFakeRole();

        await expect(role.setName("new", "reason")).resolves.toBe(role);
        await expect(role.setColors({ primaryColor: "#ffffff" })).resolves.toBe(
            role,
        );
        await expect(role.setIcon(null)).resolves.toBe(role);
        await expect(role.delete("reason")).resolves.toBe(role);
        expect(role.setName).toHaveBeenCalledExactlyOnceWith("new", "reason");
    });
});

describe("createFakeChannel", () => {
    it("defaults to a guild text channel", () => {
        const channel = createFakeChannel();

        expect(channel.type).toBe(ChannelType.GuildText);
        expect(channel.guildId).toBe("guild");
        expect(channel.parentId).toBeNull();
        expect(channel.isThread()).toBe(false);
        expect(channel.isDMBased()).toBe(false);
        expect(channel.isSendable()).toBe(true);
        expect(channel.isTextBased()).toBe(true);
        expect(channel.isVoiceBased()).toBe(false);
        expect(channel.toString()).toBe(`<#${channel.id}>`);
    });

    it.each([ChannelType.DM, ChannelType.GroupDM])(
        "is DM-based and has no guild for type %s",
        (type) => {
            const channel = createFakeChannel({ type });

            expect(channel.guildId).toBeNull();
            expect(channel.isDMBased()).toBe(true);
            expect(channel.isThread()).toBe(false);
            expect(channel.isSendable()).toBe(true);
        },
    );

    it.each([ChannelType.PublicThread, ChannelType.PrivateThread])(
        "is a thread with a parent for type %s",
        (type) => {
            const channel = createFakeChannel({ type, parentId: "parent" });

            expect(channel.isThread()).toBe(true);
            expect(channel.isDMBased()).toBe(false);
            expect(channel.parentId).toBe("parent");
            expect(channel.isTextBased()).toBe(true);
        },
    );

    it("is voice-based for a guild voice channel", () => {
        const channel = createFakeChannel({ type: ChannelType.GuildVoice });

        expect(channel.isVoiceBased()).toBe(true);
        expect(channel.isThread()).toBe(false);
        expect(channel.isDMBased()).toBe(false);
    });

    it("throws on unexpected property access", () => {
        expect(() => Reflect.get(createFakeChannel(), "unknown")).toThrow(
            'Fake channel: unexpected access to "unknown"',
        );
    });

    it("exposes the name of a guild channel", () => {
        expect(createFakeChannel({ name: "general" }).name).toBe("general");
    });

    it("throws when reading a name that was not given", () => {
        expect(() => createFakeChannel().name).toThrow(
            'Fake channel: unexpected access to "name"',
        );
    });

    it("has no name for a DM channel, even if one is given", () => {
        const channel = createFakeChannel({
            type: ChannelType.DM,
            name: "ignored",
        });

        expect(() => channel.name).toThrow(
            'Fake channel: unexpected access to "name"',
        );
    });
});
