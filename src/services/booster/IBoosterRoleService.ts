import type { RoleColorType } from "@enums/interactions/RoleColorType";
import type { RoleColorsResolvable, Snowflake } from "discord.js";

/**
 * Whether a user who is eligible to claim a booster role can still do so.
 */
export enum BoosterClaimAvailability {
    /**
     * The user has claimed a booster role already.
     */
    AlreadyClaimed = "alreadyClaimed",

    /**
     * The maximum number of booster roles have been claimed.
     */
    LimitReached = "limitReached",

    /**
     * The user can claim a booster role.
     */
    Ok = "ok",
}

/**
 * Why a requested booster role color was rejected.
 */
export enum BoosterColorRejection {
    /**
     * A solid color was requested without a color.
     */
    MissingSolidColor = "missingSolidColor",

    /**
     * The color of a solid color is not a hex code.
     */
    InvalidSolidColor = "invalidSolidColor",

    /**
     * A gradient or holographic color was requested in a server without
     * Enhanced Role Colors.
     */
    EnhancedColorsDisabled = "enhancedColorsDisabled",

    /**
     * A gradient was requested without both its primary and secondary color.
     */
    MissingGradientColors = "missingGradientColors",

    /**
     * The primary color of a gradient is not a hex code.
     */
    InvalidGradientPrimaryColor = "invalidGradientPrimaryColor",

    /**
     * The secondary color of a gradient is not a hex code.
     */
    InvalidGradientSecondaryColor = "invalidGradientSecondaryColor",
}

/**
 * A color that was accepted, or why it was rejected.
 *
 * Check `ok` to tell them apart.
 */
export type ColorValidation =
    | {
          /**
           * Whether the color was accepted.
           */
          readonly ok: true;

          /**
           * The colors to give the role.
           */
          readonly colors: RoleColorsResolvable;
      }
    | {
          /**
           * Whether the color was accepted.
           */
          readonly ok: false;

          /**
           * Why the color was rejected.
           */
          readonly reason: BoosterColorRejection;
      };

/**
 * Decides who may claim a booster role and what color it may have, and keeps
 * track of the roles that were claimed.
 */
export interface IBoosterRoleService {
    /**
     * Checks whether a user can claim a booster role.
     *
     * The checks run in the order of `BoosterClaimAvailability`, and the first
     * one that fails is returned. At most 20 booster roles can be claimed.
     * Whether the user is boosting a server that has a booster role is not
     * checked.
     *
     * @param discordId The Discord ID of the user.
     * @returns The outcome of the check.
     */
    checkAvailability(discordId: Snowflake): Promise<BoosterClaimAvailability>;

    /**
     * Records that a user has claimed a booster role.
     *
     * @param discordId The Discord ID of the user.
     * @param roleId The Discord ID of the booster role.
     */
    recordClaim(discordId: Snowflake, roleId: Snowflake): Promise<void>;

    /**
     * Gets the booster role that a user has claimed.
     *
     * @param discordId The Discord ID of the user.
     * @returns The Discord ID of the booster role, or `null` if the user has not claimed one.
     */
    getOwnedRoleId(discordId: Snowflake): Promise<Snowflake | null>;

    /**
     * Forgets the booster role that a user has claimed.
     *
     * @param discordId The Discord ID of the user.
     */
    removeRecord(discordId: Snowflake): Promise<void>;

    /**
     * Validates the colors that a user requested for their booster role.
     *
     * An absent or empty color counts as missing. The colors that a type does
     * not use are ignored.
     *
     * @param type The type of color.
     * @param primary The primary color, as a hex code such as `#ff0000`.
     * @param secondary The secondary color, as a hex code.
     * @param hasEnhancedColors Whether the server has Enhanced Role Colors, which gradient and holographic colors need.
     * @returns The colors to give the role, or why they were rejected.
     */
    validateColor(
        type: RoleColorType,
        primary: string | null,
        secondary: string | null,
        hasEnhancedColors: boolean,
    ): ColorValidation;
}
