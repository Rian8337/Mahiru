// Only import interfaces here with `import type`, otherwise the token file and
// the classes that use it form a runtime import cycle.
import type { Bot } from "@core/Bot";
import type { IConfigService } from "@services/config/IConfigService";
import type { Db } from "mongodb";
import type { Pool } from "mysql2/promise";
import type { InjectionToken } from "tsyringe";

/**
 * Tokens that dependencies are registered and resolved by.
 */
export const dependencyTokens = {
    config: Symbol.for("Config") as InjectionToken<IConfigService>,
    discordClient: Symbol.for("DiscordClient") as InjectionToken<Bot>,
    aliceDb: Symbol.for("AliceDb") as InjectionToken<Db>,
    elainaDb: Symbol.for("ElainaDb") as InjectionToken<Db>,
    officialDb: Symbol.for("OfficialDb") as InjectionToken<Pool>,
} as const;
