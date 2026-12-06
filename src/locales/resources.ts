import type { Language } from "@localization/base/Language";
import enCommon from "./en/common.json";
import enInteractionPipeline from "./en/interactionPipeline.json";
import esCommon from "./es/common.json";
import esInteractionPipeline from "./es/interactionPipeline.json";
import idCommon from "./id/common.json";
import idInteractionPipeline from "./id/interactionPipeline.json";
import krCommon from "./kr/common.json";
import krInteractionPipeline from "./kr/interactionPipeline.json";

/**
 * Translation resources by language, then by namespace.
 *
 * The files are imported statically, so the compiler emits them into `dist`.
 */
export const resources = {
    en: { common: enCommon, interactionPipeline: enInteractionPipeline },
    kr: { common: krCommon, interactionPipeline: krInteractionPipeline },
    id: { common: idCommon, interactionPipeline: idInteractionPipeline },
    es: { common: esCommon, interactionPipeline: esInteractionPipeline },
} as const satisfies Record<Language, object>;
