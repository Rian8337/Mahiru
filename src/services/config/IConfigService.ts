import type { ActivityType, Snowflake } from "discord.js";
import type { Environment } from "./environmentSchema";

/**
 * Bot-wide configuration, backed by the validated environment.
 */
export interface IConfigService {
    /**
     * The validated environment variables.
     */
    readonly env: Environment;

    /**
     * Whether the bot is running in debug mode.
     */
    readonly isDebug: boolean;

    /**
     * The IDs of the bot owners.
     */
    readonly botOwners: readonly Snowflake[];

    /**
     * The IDs of the users who can verify.
     */
    readonly verifyPerm: readonly Snowflake[];

    /**
     * The IDs of the channels that performance points are posted in.
     */
    readonly ppChannel: readonly Snowflake[];

    /**
     * The activities the bot cycles through, as a text and an activity type.
     */
    readonly activityList: readonly [
        string,
        Exclude<ActivityType, ActivityType.Custom>,
    ][];

    /**
     * The URLs of the avatars the bot cycles through.
     */
    readonly avatarList: readonly string[];

    /**
     * Whether the bot is in maintenance mode.
     */
    maintenance: boolean;

    /**
     * The reason for maintenance mode.
     */
    maintenanceReason: string;

    /**
     * The token the bot logs in with, which depends on `isDebug`.
     */
    readonly botToken: string;

    /**
     * The ID of the deploy command, which depends on `isDebug`.
     */
    readonly deployCommandId: Snowflake;

    /**
     * The ID of the undeploy command, which depends on `isDebug`.
     */
    readonly undeployCommandId: Snowflake;
}
