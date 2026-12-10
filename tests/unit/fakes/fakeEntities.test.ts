import {
    createFakeApiMember,
    createFakeChannel,
    createFakeGuild,
    createFakeMember,
    createFakeMessage,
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
