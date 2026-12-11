import { getContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import type { Environment } from "@services/config/environmentSchema";
import { ActivityType, Snowflake } from "discord.js";

/**
 * Bot-wide configuration.
 *
 * The state-backed members read the config service of the current container on
 * every access, so they follow `useContainer`.
 */
export abstract class Config {
    // Resolved on every access and never cached, so tests that swap the
    // container see their own service.
    private static get service() {
        return getContainer().resolve(dependencyTokens.config);
    }

    /**
     * The validated environment variables.
     */
    static get env(): Environment {
        return Config.service.env;
    }

    /**
     * Whether the bot is in maintenance mode.
     */
    static get maintenance(): boolean {
        return Config.service.maintenance;
    }

    static set maintenance(value: boolean) {
        Config.service.maintenance = value;
    }

    /**
     * The reason for maintenance mode.
     */
    static get maintenanceReason(): string {
        return Config.service.maintenanceReason;
    }

    static set maintenanceReason(value: string) {
        Config.service.maintenanceReason = value;
    }

    /**
     * Whether the bot is running in debug mode.
     */
    static get isDebug(): boolean {
        return Config.service.isDebug;
    }

    /**
     * Whether debug logging is enabled. This is always `false` for now.
     */
    static get enableDebugLog(): boolean {
        return false && Config.isDebug;
    }

    /**
     * The token the bot logs in with.
     */
    static get botToken(): string {
        return Config.service.botToken;
    }

    /**
     * The ID of the deploy command.
     */
    static get deployCommandId(): Snowflake {
        return Config.service.deployCommandId;
    }

    /**
     * The ID of the undeploy command.
     */
    static get undeployCommandId(): Snowflake {
        return Config.service.undeployCommandId;
    }

    static readonly botOwners = [
        "132783516176875520",
        "386742340968120321",
    ] as readonly Snowflake[];

    static readonly verifyPerm = [
        "369108742077284353",
        "595667274707370024",
        "803154670380908575",
    ] as readonly Snowflake[];

    static readonly ppChannel = [
        "325827427446161413",
        "549109230284701718",
        "635535610739687435",
        "643669133975617546",
        "635549568854917150",
    ] as readonly Snowflake[];

    static readonly activityList = [
        ["/help", ActivityType.Listening],
        ["a sleepyhead Amane-kun", ActivityType.Watching],
        ["with cooking utensils", ActivityType.Playing],
        ["exercise tracks", ActivityType.Listening],
        ["Amane-kun's voice", ActivityType.Listening],
        ["with Amane-kun", ActivityType.Playing],
        ["with Amane-kun's hair", ActivityType.Playing],
        ["with Amane-kun's pampering", ActivityType.Playing],
        ["Amane-kun exercising", ActivityType.Watching],
        ["Amane-kun's cooking", ActivityType.Competing],
        ["with Chitose", ActivityType.Playing],
        ["with my flaxen hair", ActivityType.Playing],
        ["with Amane-kun's parents", ActivityType.Playing],
    ] satisfies [
        string,
        Exclude<ActivityType, ActivityType.Custom>,
    ][] as readonly [string, Exclude<ActivityType, ActivityType.Custom>][];

    static readonly avatarList = [
        "https://i.imgur.com/39o5szl.png",
        "https://i.imgur.com/93s2cua.png",
        "https://i.imgur.com/H1nAm6w.png",
        "https://i.imgur.com/q8SOh1v.png",
        "https://i.imgur.com/NM6UcBA.png",
        "https://i.imgur.com/Zi8kSsT.png",
        "https://i.imgur.com/8tOuTpp.png",
        "https://i.imgur.com/5lcnKcR.png",
    ] as const;
}
