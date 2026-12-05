import type { Language } from "@localization/base/Language";

// Our `Language` uses "kr" for Korean, but in i18next (and `Intl.PluralRules`)
// "kr" is Kanuri and Korean is "ko". Using "kr" there would select the wrong
// plural rules, so every `Language` is converted to its i18next code at the
// boundary with i18next, and callers never see these codes.
export const i18nextLanguages = {
    en: "en",
    kr: "ko",
    id: "id",
    es: "es",
} as const satisfies Record<Language, string>;
