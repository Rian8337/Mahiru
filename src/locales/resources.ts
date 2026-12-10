import type { Language } from "@localization/base/Language";
import enCommon from "./en/common.json";
import enCreateSupportTicket from "./en/createSupportTicket.json";
import enInteractionPipeline from "./en/interactionPipeline.json";
import enPing from "./en/ping.json";
import enTicketCreate from "./en/ticketCreate.json";
import esCommon from "./es/common.json";
import esInteractionPipeline from "./es/interactionPipeline.json";
import esPing from "./es/ping.json";
import idCommon from "./id/common.json";
import idInteractionPipeline from "./id/interactionPipeline.json";
import idPing from "./id/ping.json";
import krCommon from "./kr/common.json";
import krInteractionPipeline from "./kr/interactionPipeline.json";
import krPing from "./kr/ping.json";

/**
 * Translation resources by language, then by namespace.
 *
 * The files are imported statically, so the compiler emits them into `dist`.
 */
export const resources = {
    en: {
        common: enCommon,
        interactionPipeline: enInteractionPipeline,
        createSupportTicket: enCreateSupportTicket,
        ping: enPing,
        ticketCreate: enTicketCreate,
    },
    kr: {
        common: krCommon,
        interactionPipeline: krInteractionPipeline,
        ping: krPing,
    },
    id: {
        common: idCommon,
        interactionPipeline: idInteractionPipeline,
        ping: idPing,
    },
    es: {
        common: esCommon,
        interactionPipeline: esInteractionPipeline,
        ping: esPing,
    },
} as const satisfies Record<Language, object>;
