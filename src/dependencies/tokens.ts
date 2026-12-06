// Only import interfaces here with `import type`, otherwise the token file and
// the classes that use it form a runtime import cycle.
import type { Bot } from "@core/Bot";
import type { IDiscordGateway } from "@discord/IDiscordGateway";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IPromptService } from "@discord/IPromptService";
import type { IInteractionDispatcher } from "@core/interactions/IInteractionDispatcher";
import type { IPipelineStep } from "@core/interactions/pipeline/IPipelineStep";
import type { IInteractionRouter } from "@core/interactions/routers/IInteractionRouter";
import type { IInteractionRegistry } from "@core/interactions/IInteractionRegistry";
import type { ICooldownStore } from "@services/cooldowns/ICooldownStore";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { ILocalePreferences } from "@services/locale/ILocalePreferences";
import type { ILocaleService } from "@services/locale/ILocaleService";
import type { ILogger } from "@services/logging/ILogger";
import type { IScheduler } from "@services/scheduling/IScheduler";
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
    logger: Symbol.for("Logger") as InjectionToken<ILogger>,
    i18n: Symbol.for("I18n") as InjectionToken<II18nService>,
    scheduler: Symbol.for("Scheduler") as InjectionToken<IScheduler>,
    cooldownStore: Symbol.for(
        "CooldownStore",
    ) as InjectionToken<ICooldownStore>,
    localePreferences: Symbol.for(
        "LocalePreferences",
    ) as InjectionToken<ILocalePreferences>,
    localeService: Symbol.for(
        "LocaleService",
    ) as InjectionToken<ILocaleService>,
    interactionResponder: Symbol.for(
        "InteractionResponder",
    ) as InjectionToken<IInteractionResponder>,
    discordGateway: Symbol.for(
        "DiscordGateway",
    ) as InjectionToken<IDiscordGateway>,
    promptService: Symbol.for(
        "PromptService",
    ) as InjectionToken<IPromptService>,
    officialDb: Symbol.for("OfficialDb") as InjectionToken<Pool>,
    // Every router registers under this one token, and the registry resolves them all.
    interactionRouter: Symbol.for(
        "InteractionRouter",
    ) as InjectionToken<IInteractionRouter>,
    // Every pipeline step registers under this one token. The dispatcher runs
    // them in the order of `pipelineStepOrder`, not in registration order.
    interactionPipelineStep: Symbol.for(
        "InteractionPipelineStep",
    ) as InjectionToken<IPipelineStep>,
    interactionRegistry: Symbol.for(
        "InteractionRegistry",
    ) as InjectionToken<IInteractionRegistry>,
    interactionDispatcher: Symbol.for(
        "InteractionDispatcher",
    ) as InjectionToken<IInteractionDispatcher>,
} as const;
