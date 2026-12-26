import type { Language } from "@localization/base/Language";
import enAccountRebindPreset from "./en/accountRebindPreset.json";
import enAssignSupportTicket from "./en/assignSupportTicket.json";
import enCloseSupportTicket from "./en/closeSupportTicket.json";
import enCommon from "./en/common.json";
import enCreateSupportTicket from "./en/createSupportTicket.json";
import enCreateSupportTicketWithPreset from "./en/createSupportTicketWithPreset.json";
import enEditSupportTicket from "./en/editSupportTicket.json";
import enInteractionPipeline from "./en/interactionPipeline.json";
import enMoveSupportTicket from "./en/moveSupportTicket.json";
import enPing from "./en/ping.json";
import enReopenSupportTicket from "./en/reopenSupportTicket.json";
import enSupportTicket from "./en/supportTicket.json";
import enSupportTicketGuide from "./en/supportTicketGuide.json";
import enTicket from "./en/ticket.json";
import enTicketCreate from "./en/ticketCreate.json";
import enTicketEdit from "./en/ticketEdit.json";
import enUnassignSupportTicket from "./en/unassignSupportTicket.json";
import enViewBeatmapLeaderboard from "./en/viewBeatmapLeaderboard.json";
import esCommon from "./es/common.json";
import esInteractionPipeline from "./es/interactionPipeline.json";
import esPing from "./es/ping.json";
import esViewBeatmapLeaderboard from "./es/viewBeatmapLeaderboard.json";
import idCommon from "./id/common.json";
import idInteractionPipeline from "./id/interactionPipeline.json";
import idPing from "./id/ping.json";
import idViewBeatmapLeaderboard from "./id/viewBeatmapLeaderboard.json";
import krCommon from "./kr/common.json";
import krInteractionPipeline from "./kr/interactionPipeline.json";
import krPing from "./kr/ping.json";
import krViewBeatmapLeaderboard from "./kr/viewBeatmapLeaderboard.json";

/**
 * Translation resources by language, then by namespace.
 *
 * The files are imported statically, so the compiler emits them into `dist`.
 */
export const resources = {
    en: {
        common: enCommon,
        interactionPipeline: enInteractionPipeline,
        accountRebindPreset: enAccountRebindPreset,
        assignSupportTicket: enAssignSupportTicket,
        closeSupportTicket: enCloseSupportTicket,
        createSupportTicket: enCreateSupportTicket,
        createSupportTicketWithPreset: enCreateSupportTicketWithPreset,
        editSupportTicket: enEditSupportTicket,
        moveSupportTicket: enMoveSupportTicket,
        ping: enPing,
        reopenSupportTicket: enReopenSupportTicket,
        supportTicket: enSupportTicket,
        supportTicketGuide: enSupportTicketGuide,
        ticket: enTicket,
        ticketCreate: enTicketCreate,
        ticketEdit: enTicketEdit,
        unassignSupportTicket: enUnassignSupportTicket,
        viewBeatmapLeaderboard: enViewBeatmapLeaderboard,
    },
    kr: {
        common: krCommon,
        interactionPipeline: krInteractionPipeline,
        ping: krPing,
        viewBeatmapLeaderboard: krViewBeatmapLeaderboard,
    },
    id: {
        common: idCommon,
        interactionPipeline: idInteractionPipeline,
        ping: idPing,
        viewBeatmapLeaderboard: idViewBeatmapLeaderboard,
    },
    es: {
        common: esCommon,
        interactionPipeline: esInteractionPipeline,
        ping: esPing,
        viewBeatmapLeaderboard: esViewBeatmapLeaderboard,
    },
} as const satisfies Record<Language, object>;
