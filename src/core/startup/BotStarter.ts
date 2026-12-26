import type { Bot } from "@core/Bot";
import type { IInteractionDispatcher } from "@core/interactions/IInteractionDispatcher";
import type { IInteractionLoader } from "@core/interactions/IInteractionLoader";
import type { IInteractionLookup } from "@core/interactions/IInteractionRegistry";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { ILogger } from "@services/logging/ILogger";
import type { IScheduler } from "@services/scheduling/IScheduler";
import { inject } from "@dependencies/inject";
import type { IBotStarter } from "./IBotStarter";
import type { IEventLoader } from "./IEventLoader";
import type { ILegacyStartup } from "./ILegacyStartup";

@Injectable(dependencyTokens.botStarter)
export class BotStarter implements IBotStarter {
    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly bot: Bot,
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
        @inject(dependencyTokens.scheduler)
        private readonly scheduler: IScheduler,
        // The i18n service initializes in its constructor, so it is injected
        // to be constructed before anything translates. It is not used here.
        @inject(dependencyTokens.i18n)
        _i18n: II18nService,
        // The dispatcher is otherwise first constructed on the first
        // interaction. Injecting it makes a wrong set of pipeline steps throw
        // when this class is resolved, which is before login. It is not used here.
        @inject(dependencyTokens.interactionDispatcher)
        _dispatcher: IInteractionDispatcher,
        @inject(dependencyTokens.interactionRegistry)
        private readonly registry: IInteractionLookup,
        @inject(dependencyTokens.interactionLoader)
        private readonly interactionLoader: IInteractionLoader,
        @inject(dependencyTokens.eventLoader)
        private readonly eventLoader: IEventLoader,
        @inject(dependencyTokens.legacyStartup)
        private readonly legacyStartup: ILegacyStartup,
        @inject(dependencyTokens.resourceDisposableStack)
        private readonly resourceDisposableStack: AsyncDisposableStack,
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    async start() {
        // tsyringe disposes nothing itself, so the singletons that own a
        // resource are put on the stack once they exist.
        this.resourceDisposableStack.use(this.scheduler);

        await this.legacyStartup.loadLocales();
        await this.legacyStartup.loadAnniversaryTrivia();

        // Loading validates the handlers and throws, listing every mistake, if
        // any is invalid. It then projects class-based commands into the
        // legacy collections, which is why events load after it.
        await this.interactionLoader.load();
        await this.eventLoader.load();

        await this.bot.login(this.config.botToken);

        await this.legacyStartup.initUtilities();
        await this.bot.registerDeployCommands(this.registry, this.config);

        this.logger.success("Discord API connection established");
        this.logger.success("Mahiru Shiina is up and running");
    }
}
