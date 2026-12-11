import type { Language } from "@localization/base/Language";
import type { FlatNamespace, ParseKeys } from "i18next";

/**
 * Translates a key of a namespace, optionally interpolating `{{name}}` placeholders.
 *
 * Keys are checked against the English resources, so an unknown key is a compile-time error.
 */
export type Translator<N extends FlatNamespace> = (
    key: ParseKeys<N>,
    vars?: Record<string, string | number>,
) => string;

/**
 * Translates text into the languages the bot supports.
 *
 * Text missing in a language falls back to English.
 */
export interface II18nService {
    /**
     * Translates a key.
     *
     * @param language The language to translate to.
     * @param key The key, prefixed by its namespace (`namespace:key`). The
     * `common` namespace is also accepted without a prefix. Unknown keys are
     * compile-time errors.
     * @param vars The values for the `{{name}}` placeholders.
     * @returns The translated text.
     */
    translate(
        language: Language,
        key: ParseKeys<FlatNamespace[]>,
        vars?: Record<string, string | number>,
    ): string;

    /**
     * Creates a translator for one namespace and language.
     *
     * @param namespace The namespace that keys are looked up in.
     * @param language The language to translate to.
     * @returns A translator that takes keys without the namespace prefix.
     */
    createTranslator<N extends FlatNamespace>(
        namespace: N,
        language: Language,
    ): Translator<N>;
}
