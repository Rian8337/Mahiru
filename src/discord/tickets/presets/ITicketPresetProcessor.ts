import type { Language } from "@localization/base/Language";
import type { PreparedTicket } from "@services/tickets/IAccountRebindService";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";
import type { ModalBuilder, ModalSubmitFields, Snowflake } from "discord.js";

/**
 * What a user submitted through the modal of a ticket preset.
 */
export interface TicketPresetSubmission {
    /**
     * The Discord ID of the user.
     */
    readonly userId: Snowflake;

    /**
     * The language of the user.
     */
    readonly language: Language;

    /**
     * The submitted fields of the modal.
     */
    readonly fields: ModalSubmitFields;
}

/**
 * The outcome of processing the submission of a ticket preset. The rejection is
 * the text to show the user, without the reject prefix.
 */
export type TicketPresetResult =
    | { readonly ticket: PreparedTicket }
    | { readonly rejection: string };

/**
 * Asks what a ticket preset needs and turns the answers into a ticket.
 */
export interface ITicketPresetProcessor {
    /**
     * The ID of the preset that this processor belongs to.
     */
    readonly presetId: number;

    /**
     * Builds the modal that asks what the preset needs.
     *
     * @param preset The preset.
     * @param language The language of the user.
     * @returns The modal.
     */
    buildModal(
        preset: DatabaseSupportTicketPreset,
        language: Language,
    ): ModalBuilder;

    /**
     * Processes a submission of the modal.
     *
     * @param submission What the user submitted.
     * @returns The ticket to create, or why there is none.
     */
    processSubmission(
        submission: TicketPresetSubmission,
    ): Promise<TicketPresetResult>;
}
