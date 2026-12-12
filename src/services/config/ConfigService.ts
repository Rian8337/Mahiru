// This service is the injectable face of the static `Config`.
// oxlint-disable-next-line eslint/no-restricted-imports
import { Config } from "@core/Config";
import type { Snowflake } from "discord.js";
import type { Environment } from "./environmentSchema";
import type { IConfigService } from "./IConfigService";

/**
 * The configuration of the bot, built from an already validated environment.
 */
export class ConfigService implements IConfigService {
    readonly botOwners = Config.botOwners;
    readonly verifyPerm = Config.verifyPerm;
    readonly ppChannel = Config.ppChannel;
    readonly activityList = Config.activityList;
    readonly avatarList = Config.avatarList;

    maintenance = false;
    maintenanceReason = "Unknown";

    readonly botToken: string;
    readonly deployCommandId: Snowflake;
    readonly undeployCommandId: Snowflake;

    /**
     * @param env The environment, as returned by `parseEnvironment` for the same `isDebug`.
     * @param isDebug Whether the bot runs in debug mode.
     */
    constructor(
        readonly env: Environment,
        readonly isDebug: boolean,
    ) {
        // Validation guarantees the variables of the active mode are present.
        this.botToken = (isDebug ? env.DEBUG_BOT_TOKEN : env.BOT_TOKEN)!;

        this.deployCommandId = (
            isDebug ? env.DEBUG_BOT_DEPLOY_ID : env.BOT_DEPLOY_ID
        )!;

        this.undeployCommandId = (
            isDebug ? env.DEBUG_BOT_UNDEPLOY_ID : env.BOT_UNDEPLOY_ID
        )!;
    }
}
