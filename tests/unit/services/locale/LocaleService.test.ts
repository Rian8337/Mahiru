import type { Language } from "@localization/base/Language";
import type { ILocalePreferences } from "@services/locale/ILocalePreferences";
import type { LocaleInteraction } from "@services/locale/ILocaleService";
import { LocaleService } from "@services/locale/LocaleService";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeChannel, createFakeChatInput } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { ChannelType, Locale } from "discord.js";
import { beforeEach, describe, expect, it } from "vitest";

class FakeLocalePreferences implements ILocalePreferences {
    readonly channels = new Map<string, Language>();
    readonly guilds = new Map<string, Language>();
    readonly users = new Map<string, Language>();

    getChannelLanguage(id: string) {
        return this.channels.get(id);
    }

    getGuildLanguage(id: string) {
        return this.guilds.get(id);
    }

    getUserLanguage(id: string) {
        return this.users.get(id);
    }
}

function createInteraction(
    overrides: Partial<LocaleInteraction> = {},
): LocaleInteraction {
    return {
        locale: Locale.EnglishUS,
        user: { id: "user" },
        channel: {
            type: ChannelType.GuildText,
            parentId: "category",
            isThread: () => false,
        },
        channelId: "channel",
        guildId: "guild",
        ...overrides,
    };
}

function createDmInteraction(
    overrides: Partial<LocaleInteraction> = {},
): LocaleInteraction {
    return createInteraction({
        channel: { type: ChannelType.DM, isThread: () => false },
        guildId: null,
        ...overrides,
    });
}

describe("LocaleService", () => {
    let preferences: FakeLocalePreferences;
    let service: LocaleService;

    beforeEach(() => {
        preferences = new FakeLocalePreferences();
        service = new LocaleService(preferences);
    });

    describe("in a DM", () => {
        it("uses the Discord locale in DMs", () => {
            preferences.users.set("user", "en");

            const cases: [Locale, Language][] = [
                [Locale.Korean, "kr"],
                [Locale.SpanishES, "es"],
                [Locale.Indonesian, "id"],
            ];

            for (const [locale, language] of cases) {
                expect(
                    service.getLanguageForInteraction(
                        createDmInteraction({ locale }),
                    ),
                ).toBe(language);
            }
        });

        it("falls back to the user preference in DMs for unmapped locales", () => {
            preferences.users.set("user", "id");

            expect(
                service.getLanguageForInteraction(
                    createDmInteraction({ locale: Locale.French }),
                ),
            ).toBe("id");
        });

        it("falls back to English in DMs without a user preference", () => {
            expect(
                service.getLanguageForInteraction(
                    createDmInteraction({ locale: Locale.French }),
                ),
            ).toBe("en");
        });
    });

    describe("outside a DM", () => {
        it("prefers channel over guild in guilds", () => {
            preferences.channels.set("channel", "kr");
            preferences.guilds.set("guild", "es");

            expect(service.getLanguageForInteraction(createInteraction())).toBe(
                "kr",
            );
        });

        it("falls back to the guild preference, then English", () => {
            expect(service.getLanguageForInteraction(createInteraction())).toBe(
                "en",
            );

            preferences.guilds.set("guild", "es");

            expect(service.getLanguageForInteraction(createInteraction())).toBe(
                "es",
            );
        });

        it("ignores the user preference and the Discord locale in guilds", () => {
            preferences.users.set("user", "kr");

            expect(
                service.getLanguageForInteraction(
                    createInteraction({ locale: Locale.Korean }),
                ),
            ).toBe("en");
        });

        it("uses the parent channel for threads", () => {
            preferences.channels.set("channel", "kr");
            preferences.channels.set("parent", "es");

            expect(
                service.getLanguageForInteraction(
                    createInteraction({
                        channel: {
                            type: ChannelType.PublicThread,
                            parentId: "parent",
                            isThread: () => true,
                        },
                    }),
                ),
            ).toBe("es");
        });

        it("does not look up the thread's own channel", () => {
            preferences.channels.set("channel", "kr");

            expect(
                service.getLanguageForInteraction(
                    createInteraction({
                        channel: {
                            type: ChannelType.PublicThread,
                            parentId: "parent",
                            isThread: () => true,
                        },
                    }),
                ),
            ).toBe("en");
        });

        it("treats a group DM like a guild channel", () => {
            preferences.users.set("user", "kr");
            preferences.channels.set("channel", "es");

            expect(
                service.getLanguageForInteraction(
                    createInteraction({
                        locale: Locale.Indonesian,
                        channel: {
                            type: ChannelType.GroupDM,
                            isThread: () => false,
                        },
                        guildId: null,
                    }),
                ),
            ).toBe("es");
        });

        it("resolves English for a null channel even with a user preference", () => {
            preferences.users.set("user", "kr");

            expect(
                service.getLanguageForInteraction(
                    createInteraction({
                        locale: Locale.Korean,
                        channel: null,
                        channelId: null,
                        guildId: null,
                    }),
                ),
            ).toBe("en");
        });
    });

    it("works with a plain-object interaction", () => {
        preferences.guilds.set("g1", "es");

        expect(
            service.getLanguageForInteraction({
                locale: Locale.EnglishUS,
                user: { id: "u1" },
                channel: {
                    type: ChannelType.GuildText,
                    isThread: () => false,
                },
                channelId: "c1",
                guildId: "g1",
            }),
        ).toBe("es");
    });

    describe("with a typed fake interaction", () => {
        it("resolves a DM from the Discord locale", () => {
            expect(
                service.getLanguageForInteraction(
                    createFakeChatInput({
                        commandName: "ping",
                        channel: createFakeChannel({ type: ChannelType.DM }),
                        guildId: null,
                        locale: Locale.Korean,
                    }),
                ),
            ).toBe("kr");
        });

        it("resolves a thread from its parent channel preference", () => {
            preferences.channels.set("channel", "kr");
            preferences.channels.set("parent", "es");

            expect(
                service.getLanguageForInteraction(
                    createFakeChatInput({
                        commandName: "ping",
                        channel: createFakeChannel({
                            type: ChannelType.PublicThread,
                            parentId: "parent",
                        }),
                    }),
                ),
            ).toBe("es");
        });
    });

    it("is resolved from the container over the registered preferences", async () => {
        const fake = new FakeLocalePreferences();
        fake.guilds.set("guild", "kr");

        await using container = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.localePreferences,
                    fake,
                );
            },
        });

        expect(
            container
                .resolve(dependencyTokens.localeService)
                .getLanguageForInteraction(createInteraction()),
        ).toBe("kr");
    });
});
