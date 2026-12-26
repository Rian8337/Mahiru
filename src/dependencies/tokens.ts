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
import type { DependencyContainer } from "tsyringe";
import type { MultiToken, SingleToken } from "./tokenTypes";

/**
 * Tokens that dependencies are registered and resolved by.
 */
export const dependencyTokens = {
    config: Symbol.for("Config") as SingleToken<IConfigService>,
    discordClient: Symbol.for("DiscordClient") as SingleToken<Bot>,
    aliceDb: Symbol.for("AliceDb") as SingleToken<Db>,
    elainaDb: Symbol.for("ElainaDb") as SingleToken<Db>,
    logger: Symbol.for("Logger") as SingleToken<ILogger>,
    i18n: Symbol.for("I18n") as SingleToken<II18nService>,
    scheduler: Symbol.for("Scheduler") as SingleToken<IScheduler>,
    cooldownStore: Symbol.for("CooldownStore") as SingleToken<ICooldownStore>,
    commandSettingsStore: Symbol.for(
        "CommandSettingsStore",
    ) as SingleToken<ICommandSettingsStore>,
    legacyCommandSettingsState: Symbol.for(
        "LegacyCommandSettingsState",
    ) as SingleToken<ILegacyCommandSettingsState>,
    localePreferences: Symbol.for(
        "LocalePreferences",
    ) as SingleToken<ILocalePreferences>,
    localeService: Symbol.for("LocaleService") as SingleToken<ILocaleService>,
    interactionResponder: Symbol.for(
        "InteractionResponder",
    ) as SingleToken<IInteractionResponder>,
    discordGateway: Symbol.for(
        "DiscordGateway",
    ) as SingleToken<IDiscordGateway>,
    messageFormatter: Symbol.for(
        "MessageFormatter",
    ) as SingleToken<IMessageFormatter>,
    promptService: Symbol.for("PromptService") as SingleToken<IPromptService>,
    officialDb: Symbol.for("OfficialDb") as SingleToken<Pool>,
    databaseHealthRepository: Symbol.for(
        "DatabaseHealthRepository",
    ) as SingleToken<IDatabaseHealthRepository>,
    droidServerHealthClient: Symbol.for(
        "DroidServerHealthClient",
    ) as SingleToken<IDroidServerHealthClient>,
    pingService: Symbol.for("PingService") as SingleToken<IPingService>,
    boosterRoleRepository: Symbol.for(
        "BoosterRoleRepository",
    ) as SingleToken<IBoosterRoleRepository>,
    boosterRoleService: Symbol.for(
        "BoosterRoleService",
    ) as SingleToken<IBoosterRoleService>,
    supportTicketRepository: Symbol.for(
        "SupportTicketRepository",
    ) as SingleToken<ISupportTicketRepository>,
    supportTicketPresetRepository: Symbol.for(
        "SupportTicketPresetRepository",
    ) as SingleToken<ISupportTicketPresetRepository>,
    supportTicketService: Symbol.for(
        "SupportTicketService",
    ) as SingleToken<ISupportTicketService>,
    supportTicketPolicy: Symbol.for(
        "SupportTicketPolicy",
    ) as SingleToken<ISupportTicketPolicy>,
    supportTicketPresenter: Symbol.for(
        "SupportTicketPresenter",
    ) as SingleToken<ISupportTicketPresenter>,
    supportTicketThreadGateway: Symbol.for(
        "SupportTicketThreadGateway",
    ) as SingleToken<ISupportTicketThreadGateway>,
    userBindRepository: Symbol.for(
        "UserBindRepository",
    ) as SingleToken<IUserBindRepository>,
    droidAccountLookupService: Symbol.for(
        "DroidAccountLookupService",
    ) as SingleToken<IDroidAccountLookupService>,
    accountRebindService: Symbol.for(
        "AccountRebindService",
    ) as SingleToken<IAccountRebindService>,
    // Every preset processor registers under this one token, and the registry
    // resolves them all.
    ticketPresetProcessor: Symbol.for(
        "TicketPresetProcessor",
    ) as MultiToken<ITicketPresetProcessor>,
    ticketPresetProcessorRegistry: Symbol.for(
        "TicketPresetProcessorRegistry",
    ) as SingleToken<ITicketPresetProcessorRegistry>,
    supportTicketGuidePresenter: Symbol.for(
        "SupportTicketGuidePresenter",
    ) as SingleToken<ISupportTicketGuidePresenter>,
    beatmapLookupService: Symbol.for(
        "BeatmapLookupService",
    ) as SingleToken<IBeatmapLookupService>,
    beatmapLeaderboardPresenter: Symbol.for(
        "BeatmapLeaderboardPresenter",
    ) as SingleToken<IBeatmapLeaderboardPresenter>,
    // Every router registers under this one token, and the registry resolves them all.
    interactionRouter: Symbol.for(
        "InteractionRouter",
    ) as MultiToken<IInteractionRouter>,
    // Every pipeline step registers under this one token. The dispatcher runs
    // them in the order of `pipelineStepOrder`, not in registration order.
    interactionPipelineStep: Symbol.for(
        "InteractionPipelineStep",
    ) as MultiToken<IPipelineStep>,
    interactionRegistry: Symbol.for(
        "InteractionRegistry",
    ) as SingleToken<IInteractionRegistry>,
    interactionDispatcher: Symbol.for(
        "InteractionDispatcher",
    ) as SingleToken<IInteractionDispatcher>,
    // The container that the dependencies were registered into, for the code
    // that registers classes into it at runtime.
    dependencyContainer: Symbol.for(
        "DependencyContainer",
    ) as SingleToken<DependencyContainer>,
    // The stack that owns what must be released on shutdown, in reverse order of acquisition.
    resourceDisposableStack: Symbol.for(
        "ResourceDisposableStack",
    ) as SingleToken<AsyncDisposableStack>,
    resourceDisposer: Symbol.for(
        "ResourceDisposer",
    ) as SingleToken<IResourceDisposer>,
    processExit: Symbol.for("ProcessExit") as SingleToken<
        (code: number) => void
    >,
    shutdownTimeoutMs: Symbol.for("ShutdownTimeoutMs") as SingleToken<number>,
    interactionLoader: Symbol.for(
        "InteractionLoader",
    ) as SingleToken<IInteractionLoader>,
    eventLoader: Symbol.for("EventLoader") as SingleToken<IEventLoader>,
    legacyStartup: Symbol.for("LegacyStartup") as SingleToken<ILegacyStartup>,
    botStarter: Symbol.for("BotStarter") as SingleToken<IBotStarter>,
    shutdownHandler: Symbol.for(
        "ShutdownHandler",
    ) as SingleToken<IShutdownHandler>,
    unhandledRejectionHandler: Symbol.for(
        "UnhandledRejectionHandler",
    ) as SingleToken<IUnhandledRejectionHandler>,
} as const;
