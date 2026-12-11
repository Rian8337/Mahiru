import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { resources } from "@locales/resources";
import type { Language } from "@localization/base/Language";
import i18next, { type FlatNamespace, type ParseKeys } from "i18next";
import { i18nextLanguages } from "./i18nextLanguages";
import type { II18nService, Translator } from "./II18nService";

/**
 * An `II18nService` backed by `i18next` and the JSON files in `src/locales`.
 */
@Injectable(dependencyTokens.i18n)
export class I18nService implements II18nService {
    // A dedicated instance, so services and tests never share the global one.
    private readonly i18n = i18next.createInstance();

    constructor() {
        // `initAsync: false` makes init synchronous for bundled resources, so
        // `translate` works right after construction.
        void this.i18n.init({
            resources: Object.fromEntries(
                Object.entries(resources).map(([language, namespaces]) => [
                    i18nextLanguages[language as Language],
                    namespaces,
                ]),
            ),
            fallbackLng: "en",
            defaultNS: "common",
            initAsync: false,
            // Discord messages are not HTML, so escaping would corrupt values,
            // and legacy strings carry `%s` placeholders and markdown.
            interpolation: { escapeValue: false },
        });
    }

    translate(
        language: Language,
        key: ParseKeys<FlatNamespace[]>,
        vars?: Record<string, string | number>,
    ): string {
        // i18next's `t` overloads do not accept the key union as a whole and
        // type its return value by key, so the cast only bridges the typings.
        // Keys are already checked at this method's signature.
        return this.i18n.t(key as never, {
            ...vars,
            lng: i18nextLanguages[language],
        }) as string;
    }

    createTranslator<N extends FlatNamespace>(
        namespace: N,
        language: Language,
    ): Translator<N> {
        return (key, vars) =>
            // The key is checked by `Translator<N>`, and prefixing it with
            // the namespace yields a key that `translate` accepts.
            this.translate(
                language,
                `${namespace}:${key as string}` as ParseKeys<FlatNamespace[]>,
                vars,
            );
    }
}
