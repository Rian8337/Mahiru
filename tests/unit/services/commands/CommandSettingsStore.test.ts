import { CommandSettingsStore } from "@services/commands/CommandSettingsStore";
import { Collection } from "discord.js";
import { describe, expect, it } from "vitest";

describe("CommandSettingsStore", () => {
    it("starts with no settings and a zero global cooldown", () => {
        const store = new CommandSettingsStore();

        expect(store.channelDisabledCommands.size).toBe(0);
        expect(store.guildDisabledCommands.size).toBe(0);
        expect(store.globallyDisabledCommands.size).toBe(0);
        expect(store.globalCommandCooldown).toBe(0);
    });

    describe("globalCooldown", () => {
        it("starts at zero and follows the legacy state", () => {
            const store = new CommandSettingsStore();

            expect(store.globalCooldown).toBe(0);

            store.globalCommandCooldown = 15;

            expect(store.globalCooldown).toBe(15);
        });
    });

    describe("command cooldown getters", () => {
        it("return undefined when nothing is set", () => {
            const store = new CommandSettingsStore();

            expect(store.getGlobalCommandCooldown("ping")).toBeUndefined();
            expect(
                store.getGuildCommandCooldown("guild", "ping"),
            ).toBeUndefined();
            expect(
                store.getChannelCommandCooldown("channel", "ping"),
            ).toBeUndefined();
        });

        it("return the stored values, including -1", () => {
            const store = new CommandSettingsStore();

            store.globallyDisabledCommands.set("ping", -1);
            store.guildDisabledCommands.set(
                "guild",
                new Collection([["ping", { name: "ping", cooldown: 30 }]]),
            );
            store.channelDisabledCommands.set(
                "channel",
                new Collection([["ping", { name: "ping", cooldown: -1 }]]),
            );

            expect(store.getGlobalCommandCooldown("ping")).toBe(-1);
            expect(store.getGuildCommandCooldown("guild", "ping")).toBe(30);
            expect(store.getChannelCommandCooldown("channel", "ping")).toBe(-1);
            expect(
                store.getGuildCommandCooldown("guild", "pong"),
            ).toBeUndefined();
        });
    });

    describe("isCommandEnabled", () => {
        it("is true with empty state", () => {
            const store = new CommandSettingsStore();

            expect(store.isCommandEnabled("ping", "guild", "channel")).toBe(
                true,
            );
        });

        it("is false when the command is disabled globally", () => {
            const store = new CommandSettingsStore();

            store.globallyDisabledCommands.set("ping", -1);

            expect(store.isCommandEnabled("ping", "guild", "channel")).toBe(
                false,
            );
        });

        it("is false when the command is disabled in the guild", () => {
            const store = new CommandSettingsStore();

            store.guildDisabledCommands.set(
                "guild",
                new Collection([["ping", { name: "ping", cooldown: -1 }]]),
            );

            expect(store.isCommandEnabled("ping", "guild", "channel")).toBe(
                false,
            );
        });

        it("is false when the command is disabled in the channel", () => {
            const store = new CommandSettingsStore();

            store.channelDisabledCommands.set(
                "channel",
                new Collection([["ping", { name: "ping", cooldown: -1 }]]),
            );

            expect(store.isCommandEnabled("ping", "guild", "channel")).toBe(
                false,
            );
        });

        it("is true when every level only has a cooldown", () => {
            const store = new CommandSettingsStore();
            const cooldown = new Collection([
                ["ping", { name: "ping", cooldown: 30 }],
            ]);

            store.globallyDisabledCommands.set("ping", 30);
            store.guildDisabledCommands.set("guild", cooldown);
            store.channelDisabledCommands.set("channel", cooldown);

            expect(store.isCommandEnabled("ping", "guild", "channel")).toBe(
                true,
            );
        });

        it("ignores guild settings when there is no guild", () => {
            const store = new CommandSettingsStore();

            store.guildDisabledCommands.set(
                "guild",
                new Collection([["ping", { name: "ping", cooldown: -1 }]]),
            );

            expect(store.isCommandEnabled("ping", null, "channel")).toBe(true);
        });
    });
});
