import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { RoleColorType } from "@enums/interactions/RoleColorType";
import type { IBoosterRoleRepository } from "@repositories/IBoosterRoleRepository";
import { StringHelper } from "@utils/helpers/StringHelper";
import { Constants, type HexColorString, type Snowflake } from "discord.js";
import { inject } from "@dependencies/inject";
import {
    BoosterClaimAvailability,
    BoosterColorRejection,
    type ColorValidation,
    type IBoosterRoleService,
} from "./IBoosterRoleService";

const maxBoosterRoles = 20;

function isHexColor(value: string): value is HexColorString {
    return StringHelper.isValidHexCode(value);
}

function reject(reason: BoosterColorRejection): ColorValidation {
    return { ok: false, reason };
}

/**
 * An `IBoosterRoleService` that keeps its records in an `IBoosterRoleRepository`.
 */
@Injectable(dependencyTokens.boosterRoleService)
export class BoosterRoleService implements IBoosterRoleService {
    constructor(
        @inject(dependencyTokens.boosterRoleRepository)
        private readonly repository: IBoosterRoleRepository,
    ) {}

    async checkAvailability(
        discordId: Snowflake,
    ): Promise<BoosterClaimAvailability> {
        if (await this.repository.findByDiscordId(discordId)) {
            return BoosterClaimAvailability.AlreadyClaimed;
        }

        if ((await this.repository.countRoles()) >= maxBoosterRoles) {
            return BoosterClaimAvailability.LimitReached;
        }

        return BoosterClaimAvailability.Ok;
    }

    recordClaim(discordId: Snowflake, roleId: Snowflake): Promise<void> {
        return this.repository.insertRole({ discordId, roleId });
    }

    async getOwnedRoleId(discordId: Snowflake): Promise<Snowflake | null> {
        const role = await this.repository.findByDiscordId(discordId);

        return role?.roleId ?? null;
    }

    removeRecord(discordId: Snowflake): Promise<void> {
        return this.repository.deleteByDiscordId(discordId);
    }

    validateColor(
        type: RoleColorType,
        primary: string | null,
        secondary: string | null,
        hasEnhancedColors: boolean,
    ): ColorValidation {
        switch (type) {
            case RoleColorType.Solid:
                if (!primary) {
                    return reject(BoosterColorRejection.MissingSolidColor);
                }

                if (!isHexColor(primary)) {
                    return reject(BoosterColorRejection.InvalidSolidColor);
                }

                return { ok: true, colors: { primaryColor: primary } };

            case RoleColorType.Gradient:
                if (!hasEnhancedColors) {
                    return reject(BoosterColorRejection.EnhancedColorsDisabled);
                }

                if (!primary || !secondary) {
                    return reject(BoosterColorRejection.MissingGradientColors);
                }

                if (!isHexColor(primary)) {
                    return reject(
                        BoosterColorRejection.InvalidGradientPrimaryColor,
                    );
                }

                if (!isHexColor(secondary)) {
                    return reject(
                        BoosterColorRejection.InvalidGradientSecondaryColor,
                    );
                }

                return {
                    ok: true,
                    colors: {
                        primaryColor: primary,
                        secondaryColor: secondary,
                    },
                };

            case RoleColorType.Holographic:
                if (!hasEnhancedColors) {
                    return reject(BoosterColorRejection.EnhancedColorsDisabled);
                }

                return {
                    ok: true,
                    colors: {
                        primaryColor: Constants.HolographicStyle.Primary,
                        secondaryColor: Constants.HolographicStyle.Secondary,
                        tertiaryColor: Constants.HolographicStyle.Tertiary,
                    },
                };
        }
    }
}
