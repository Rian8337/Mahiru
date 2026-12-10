import { resources } from "@locales/resources";
import type { Language } from "@localization/base/Language";
import { I18nService } from "@services/i18n/I18nService";
import { describe, expect, it } from "vitest";

const languages: readonly Language[] = ["en", "kr", "id", "es"];

type Key = "pong" | "discordWs" | "droidServer" | "elainaDb" | "aliceDb";

// The texts as users see them. They were ported verbatim from the
// `Ping*Translation` classes of the legacy localization, and are pinned here
// because the JSON is the only source now: changing a text on purpose means
// changing it here too.
const pinnedTexts: Record<Language, Record<Key, string>> = {
    en: {
        pong: "Pong!",
        discordWs: "Discord Websocket",
        droidServer: "osu!droid Server",
        elainaDb: "Elaina Database",
        aliceDb: "Alice Database",
    },
    kr: {
        pong: "Pong!",
        discordWs: "디스코드 웹소켓",
        droidServer: "osu!droid 서버",
        elainaDb: "Elaina 데이터베이스",
        aliceDb: "Alice 데이터베이스",
    },
    id: {
        pong: "Pong!",
        discordWs: "Soket Web Discord",
        droidServer: "Server osu!droid",
        elainaDb: "Basis Data Elaina",
        aliceDb: "Basis Data Alice",
    },
    es: {
        pong: "Pong!",
        discordWs: "Discord Websocket",
        droidServer: "Servidor de osu!droid",
        elainaDb: "Base de datos de Elaina",
        aliceDb: "Base de datos de Alice",
    },
};

describe("the ping namespace", () => {
    const i18n = new I18nService();

    it("has the same keys in every language", () => {
        const keys = Object.keys(pinnedTexts.en).sort();

        for (const language of languages) {
            expect(Object.keys(resources[language].ping).sort()).toEqual(keys);
        }
    });

    describe.each(languages)("in %s", (language) => {
        it.each(Object.keys(pinnedTexts.en) as Key[])(
            "keeps %s as it was ported",
            (key) => {
                expect(i18n.translate(language, `ping:${key}`)).toBe(
                    pinnedTexts[language][key],
                );
            },
        );
    });
});
