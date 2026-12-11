import { I18nService } from "@services/i18n/I18nService";
import { describe, expect, it } from "vitest";

describe("I18nService", () => {
    it("translates in the requested language", () => {
        const service = new I18nService();

        expect(service.translate("kr", "common:test.everyLanguage")).toBe(
            "모든 언어에 있는 키",
        );

        expect(service.translate("en", "common:test.everyLanguage")).toBe(
            "Key present in every language",
        );
    });

    it("falls back to en when the key is missing in kr", () => {
        const service = new I18nService();

        expect(service.translate("kr", "common:test.englishOnly")).toBe(
            "Key present only in English",
        );
    });

    it("interpolates {{vars}}", () => {
        const service = new I18nService();

        expect(
            service.translate("id", "common:test.greeting", { name: "Mahiru" }),
        ).toBe("Halo, Mahiru!");
    });

    it("binds the namespace and language when creating a translator", () => {
        const service = new I18nService();
        const translate = service.createTranslator("common", "kr");

        expect(translate("test.everyLanguage")).toBe("모든 언어에 있는 키");
        expect(translate("test.englishOnly")).toBe(
            "Key present only in English",
        );
        expect(translate("test.greeting", { name: "Mahiru" })).toBe(
            "안녕하세요, Mahiru님!",
        );
    });
});

describe("I18nService key typing", () => {
    // These only matter to `pnpm type-check`. Vitest does not type-check, so
    // the calls are wrapped and never run.
    it("rejects unknown keys at compile time", () => {
        const service = new I18nService();

        const checkTypes = () => {
            const translate = service.createTranslator("common", "en");

            // @ts-expect-error The key does not exist in the namespace.
            translate("test.doesNotExist");

            // @ts-expect-error The key does not exist in the namespace.
            service.translate("en", "common:test.doesNotExist");

            // @ts-expect-error The namespace does not exist.
            service.createTranslator("missing", "en");
        };

        expect(checkTypes).toBeTypeOf("function");
    });
});

describe("I18nService plurals", () => {
    it("uses the Korean plural rules for kr", () => {
        const service = new I18nService();

        // Korean has only the "other" category, so count 1 must not select
        // an "_one" form or fall back to English.
        expect(
            service.translate("kr", "common:test.itemCount", { count: 1 }),
        ).toBe("항목 1개");
    });

    it("never selects a one form for kr", () => {
        const service = new I18nService();

        // The kr fixture has a "one" form that Korean plural rules never
        // select. It is chosen if kr is passed to i18next as Kanuri ("kr")
        // instead of Korean ("ko"), which falls back to English rules.
        expect(
            service.translate("kr", "common:test.pluralProbe", { count: 1 }),
        ).toBe("other form");
    });

    it("selects plural forms by count", () => {
        const service = new I18nService();

        expect(
            service.translate("en", "common:test.itemCount", { count: 1 }),
        ).toBe("1 item");

        expect(
            service.translate("en", "common:test.itemCount", { count: 2 }),
        ).toBe("2 items");
    });
});
