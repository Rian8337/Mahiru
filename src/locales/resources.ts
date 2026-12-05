import type { Language } from "@localization/base/Language";
import enCommon from "./en/common.json";
import esCommon from "./es/common.json";
import idCommon from "./id/common.json";
import krCommon from "./kr/common.json";

/**
 * Translation resources by language, then by namespace.
 *
 * The files are imported statically, so the compiler emits them into `dist`.
 */
export const resources = {
    en: { common: enCommon },
    kr: { common: krCommon },
    id: { common: idCommon },
    es: { common: esCommon },
} as const satisfies Record<Language, object>;
