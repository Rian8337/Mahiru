import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";

/**
 * Creates the data of a support ticket preset.
 *
 * By default it is the preset `1`, `"Account Rebind"`, with the title
 * `"Rebind"`.
 *
 * @param overrides Fields that differ from the defaults.
 * @returns A new preset.
 */
export function createFakeSupportTicketPreset(
    overrides: Partial<DatabaseSupportTicketPreset> = {},
): DatabaseSupportTicketPreset {
    return {
        id: 1,
        name: "Account Rebind",
        title: "Rebind",
        ...overrides,
    };
}
