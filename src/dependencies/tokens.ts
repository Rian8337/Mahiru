// Only import interfaces here with `import type`, otherwise the token file and
// the classes that use it form a runtime import cycle.
import type { Bot } from "@core/Bot";
import type { IBeatmapLeaderboardPresenter } from "@discord/beatmaps/IBeatmapLeaderboardPresenter";
import type { IDiscordGateway } from "@discord/IDiscordGateway";
import type { IInteractionResponder } from "@discord/IInteractionResponder";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import type { IPromptService } from "@discord/IPromptService";
import type { ISupportTicketGuidePresenter } from "@discord/tickets/ISupportTicketGuidePresenter";
import type { ISupportTicketPresenter } from "@discord/tickets/ISupportTicketPresenter";
import type { ISupportTicketThreadGateway } from "@discord/tickets/ISupportTicketThreadGateway";
import type { ITicketPresetProcessor } from "@discord/tickets/presets/ITicketPresetProcessor";
import type { ITicketPresetProcessorRegistry } from "@discord/tickets/presets/ITicketPresetProcessorRegistry";
import type { IBotStarter } from "@core/startup/IBotStarter";
import type { IEventLoader } from "@core/startup/IEventLoader";
import type { ILegacyStartup } from "@core/startup/ILegacyStartup";
import type { IResourceDisposer } from "@core/startup/IResourceDisposer";
import type { IShutdownHandler } from "@core/startup/IShutdownHandler";
import type { IUnhandledRejectionHandler } from "@core/startup/IUnhandledRejectionHandler";
import type { IInteractionLoader } from "@core/interactions/IInteractionLoader";
import type { IInteractionDispatcher } from "@core/interactions/IInteractionDispatcher";
import type { IPipelineStep } from "@core/interactions/pipeline/IPipelineStep";
import type { IInteractionRouter } from "@core/interactions/routers/IInteractionRouter";
import type { IInteractionRegistry } from "@core/interactions/IInteractionRegistry";
import type { IBoosterRoleRepository } from "@repositories/IBoosterRoleRepository";
import type { IDatabaseHealthRepository } from "@repositories/IDatabaseHealthRepository";
import type { ISupportTicketPresetRepository } from "@repositories/ISupportTicketPresetRepository";
import type { ISupportTicketRepository } from "@repositories/ISupportTicketRepository";
import type { IUserBindRepository } from "@repositories/IUserBindRepository";
import type { IBeatmapLookupService } from "@services/beatmaps/IBeatmapLookupService";
import type { IBoosterRoleService } from "@services/booster/IBoosterRoleService";
import type { ICommandSettingsStore } from "@services/commands/ICommandSettingsStore";
import type { ILegacyCommandSettingsState } from "@services/commands/ILegacyCommandSettingsState";
import type { ICooldownStore } from "@services/cooldowns/ICooldownStore";
import type { IDroidAccountLookupService } from "@services/droid/IDroidAccountLookupService";
import type { IDroidServerHealthClient } from "@services/droid/IDroidServerHealthClient";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { ILocalePreferences } from "@services/locale/ILocalePreferences";
import type { ILocaleService } from "@services/locale/ILocaleService";
import type { ILogger } from "@services/logging/ILogger";
import type { IPingService } from "@services/ping/IPingService";
import type { IScheduler } from "@services/scheduling/IScheduler";
import type { IAccountRebindService } from "@services/tickets/IAccountRebindService";
import type { ISupportTicketPolicy } from "@services/tickets/ISupportTicketPolicy";
import type { ISupportTicketService } from "@services/tickets/ISupportTicketService";
import type { Db } from "mongodb";
import type { Pool } from "mysql2/promise";
import type { DependencyContainer, InjectionToken } from "tsyringe";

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
    commandSettingsStore: Symbol.for(
        "CommandSettingsStore",
    ) as InjectionToken<ICommandSettingsStore>,
    legacyCommandSettingsState: Symbol.for(
        "LegacyCommandSettingsState",
    ) as InjectionToken<ILegacyCommandSettingsState>,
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
    messageFormatter: Symbol.for(
        "MessageFormatter",
    ) as InjectionToken<IMessageFormatter>,
    promptService: Symbol.for(
        "PromptService",
    ) as InjectionToken<IPromptService>,
    officialDb: Symbol.for("OfficialDb") as InjectionToken<Pool>,
    databaseHealthRepository: Symbol.for(
        "DatabaseHealthRepository",
    ) as InjectionToken<IDatabaseHealthRepository>,
    droidServerHealthClient: Symbol.for(
        "DroidServerHealthClient",
    ) as InjectionToken<IDroidServerHealthClient>,
    pingService: Symbol.for("PingService") as InjectionToken<IPingService>,
    boosterRoleRepository: Symbol.for(
        "BoosterRoleRepository",
    ) as InjectionToken<IBoosterRoleRepository>,
    boosterRoleService: Symbol.for(
        "BoosterRoleService",
    ) as InjectionToken<IBoosterRoleService>,
    supportTicketRepository: Symbol.for(
        "SupportTicketRepository",
    ) as InjectionToken<ISupportTicketRepository>,
    supportTicketPresetRepository: Symbol.for(
        "SupportTicketPresetRepository",
    ) as InjectionToken<ISupportTicketPresetRepository>,
    supportTicketService: Symbol.for(
        "SupportTicketService",
    ) as InjectionToken<ISupportTicketService>,
    supportTicketPolicy: Symbol.for(
        "SupportTicketPolicy",
    ) as InjectionToken<ISupportTicketPolicy>,
    supportTicketPresenter: Symbol.for(
        "SupportTicketPresenter",
    ) as InjectionToken<ISupportTicketPresenter>,
    supportTicketThreadGateway: Symbol.for(
        "SupportTicketThreadGateway",
    ) as InjectionToken<ISupportTicketThreadGateway>,
    userBindRepository: Symbol.for(
        "UserBindRepository",
    ) as InjectionToken<IUserBindRepository>,
    droidAccountLookupService: Symbol.for(
        "DroidAccountLookupService",
    ) as InjectionToken<IDroidAccountLookupService>,
    accountRebindService: Symbol.for(
        "AccountRebindService",
    ) as InjectionToken<IAccountRebindService>,
    // Every preset processor registers under this one token, and the registry
    // resolves them all.
    ticketPresetProcessor: Symbol.for(
        "TicketPresetProcessor",
    ) as InjectionToken<ITicketPresetProcessor>,
    ticketPresetProcessorRegistry: Symbol.for(
        "TicketPresetProcessorRegistry",
    ) as InjectionToken<ITicketPresetProcessorRegistry>,
    supportTicketGuidePresenter: Symbol.for(
        "SupportTicketGuidePresenter",
    ) as InjectionToken<ISupportTicketGuidePresenter>,
    beatmapLookupService: Symbol.for(
        "BeatmapLookupService",
    ) as InjectionToken<IBeatmapLookupService>,
    beatmapLeaderboardPresenter: Symbol.for(
        "BeatmapLeaderboardPresenter",
    ) as InjectionToken<IBeatmapLeaderboardPresenter>,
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
    // The container that the dependencies were registered into, for the code
    // that registers classes into it at runtime.
    dependencyContainer: Symbol.for(
        "DependencyContainer",
    ) as InjectionToken<DependencyContainer>,
    // The stack that owns what must be released on shutdown, in reverse order of acquisition.
    resourceDisposableStack: Symbol.for(
        "ResourceDisposableStack",
    ) as InjectionToken<AsyncDisposableStack>,
    resourceDisposer: Symbol.for(
        "ResourceDisposer",
    ) as InjectionToken<IResourceDisposer>,
    processExit: Symbol.for("ProcessExit") as InjectionToken<
        (code: number) => void
    >,
    shutdownTimeoutMs: Symbol.for(
        "ShutdownTimeoutMs",
    ) as InjectionToken<number>,
    interactionLoader: Symbol.for(
        "InteractionLoader",
    ) as InjectionToken<IInteractionLoader>,
    eventLoader: Symbol.for("EventLoader") as InjectionToken<IEventLoader>,
    legacyStartup: Symbol.for(
        "LegacyStartup",
    ) as InjectionToken<ILegacyStartup>,
    botStarter: Symbol.for("BotStarter") as InjectionToken<IBotStarter>,
    shutdownHandler: Symbol.for(
        "ShutdownHandler",
    ) as InjectionToken<IShutdownHandler>,
    unhandledRejectionHandler: Symbol.for(
        "UnhandledRejectionHandler",
    ) as InjectionToken<IUnhandledRejectionHandler>,
} as const;
