import { readdir } from "fs/promises";
import { join } from "path";
import {
    ApplicationCommandData,
    Client,
    Collection,
    GatewayIntentBits,
    Partials,
} from "discord.js";
import consola from "consola";
import { Event } from "@structures/core/Event";
import { LoungeLockManager } from "@utils/managers/LoungeLockManager";
import { ProfileManager } from "@utils/managers/ProfileManager";
import { DatabaseManager } from "@database/DatabaseManager";
import { MongoConnections } from "@database/mongo/MongoConnections";
import { CommandUtilManager } from "@utils/managers/CommandUtilManager";
import { EventUtil } from "@structures/core/EventUtil";
import { StringHelper } from "@utils/helpers/StringHelper";
import { Manager } from "@utils/base/Manager";
import { BotInteractions } from "@structures/core/BotInteractions";
import { InteractionLoader } from "@core/interactions/InteractionLoader";
import { listEventUtilityNames } from "@core/listEventUtilityNames";
import { loadCommonJsModule } from "@core/loadCommonJsModule";
import { getContainer } from "@dependencies/container";
import { registerDependencies } from "@dependencies/register";
import { dependencyTokens } from "@dependencies/tokens";
import { getOfficialPool } from "@database/official/OfficialDatabasePool";
import { Config } from "./Config";
import { LocaleHelper } from "@utils/helpers/LocaleHelper";
import { AnniversaryTriviaManager } from "@utils/managers/AnniversaryTriviaManager";
import { PunishmentManager } from "@utils/managers/PunishmentManager";

/**
 * The starting point of the bot.
 *
 * Upon initialization, the bot will automatically log in.
 */
export class Bot extends Client<true> {
    /**
     * The interactions that this bot has.
     */
    readonly interactions: BotInteractions = {
        autocomplete: new Collection(),
        button: new Collection(),
        chatInput: new Collection(),
        contextMenu: {
            message: new Collection(),
            user: new Collection(),
        },
        modalSubmit: new Collection(),
    };

    /**
     * The event utilities that this bot has, mapped by the event's name, and each utility mapped by its name.
     */
    readonly eventUtilities = new Collection<
        string,
        Collection<string, EventUtil>
    >();

    /**
     * Whether the bot has been initialized.
     */
    private isInitialized = false;

    constructor() {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.GuildModeration,
                GatewayIntentBits.GuildVoiceStates,
                GatewayIntentBits.GuildEmojisAndStickers,
                GatewayIntentBits.GuildMessageReactions,
                GatewayIntentBits.DirectMessages,
                GatewayIntentBits.MessageContent,
            ],
            partials: [
                Partials.Channel,
                Partials.GuildMember,
                Partials.GuildScheduledEvent,
                Partials.User,
                Partials.Message,
                Partials.Reaction,
                Partials.ThreadMember,
            ],
        });

        Manager.init(this);
    }

    /**
     * Initializes the bot.
     */
    async start(): Promise<void> {
        if (this.isInitialized) {
            return;
        }

        this.isInitialized = true;

        consola.wrapAll();

        // Task 19 owns the connections and closes them on shutdown.
        const mongoConnections = await MongoConnections.connect(
            MongoConnections.buildUris(Config.env),
        );

        DatabaseManager.use(mongoConnections);

        // Interim wiring until Task 19 consolidates startup. It runs once and
        // before login, so services resolve from a registered container. The
        // config and official pool are the instances main.ts registered by hand,
        // and Task 19 removes those manual registerInstance calls. Interactions
        // load after this because class-based handlers are resolved from the
        // container; legacy modules do not need it.
        registerDependencies(getContainer(), {
            config: getContainer().resolve(dependencyTokens.config),
            discordClient: this,
            aliceDb: mongoConnections.aliceDb,
            elainaDb: mongoConnections.elainaDb,
            officialDb: getOfficialPool(),
        });

        await InteractionLoader.load(
            join(__dirname, "..", "interactions"),
            this,
            getContainer(),
            getContainer().resolve(dependencyTokens.interactionRegistry),
        );
        await this.loadEvents();
        await LocaleHelper.loadLocales();
        await AnniversaryTriviaManager.init();

        await super.login(Config.botToken);

        await this.initUtils();
        await this.registerDeployCommands();

        consola.success("Discord API connection established");
        consola.success("Mahiru Shiina is up and running");
    }

    /**
     * Loads events and event utilities from `events` directory.
     */
    private async loadEvents(): Promise<void> {
        consola.info("Loading events and event utilities");

        const eventsPath = join(__dirname, "..", "events");
        const events = await readdir(eventsPath);

        let i = 0;

        for (const event of events) {
            const file = loadCommonJsModule<Event>(
                join(eventsPath, event, event),
            );

            super.on(event, file.run.bind(null, this));

            const eventUtils = await listEventUtilityNames(
                join(eventsPath, event),
            );

            // An event without utilities is not listed among the toggleable ones.
            if (eventUtils.length > 0) {
                this.eventUtilities.set(event, new Collection());
            }

            ++i;

            let j = 0;

            for (const eventUtil of eventUtils) {
                consola.success(
                    "%d.%d. %s :: %s event utility loaded",
                    i,
                    ++j,
                    event,
                    eventUtil,
                );

                const eventUtility = loadCommonJsModule<EventUtil>(
                    join(eventsPath, event, "utils", eventUtil),
                );

                this.eventUtilities.get(event)!.set(eventUtil, eventUtility);
            }
        }
    }

    /**
     * Initializes utilities.
     */
    private async initUtils(): Promise<void> {
        ProfileManager.init();
        await CommandUtilManager.init();
        await LoungeLockManager.init();
        await PunishmentManager.init();
    }

    /**
     * Registers deploy and undeploy commands to register other commands.
     *
     * @param forceRegister Whether to force register the commands.
     */
    private async registerDeployCommands(
        forceRegister?: boolean,
    ): Promise<void> {
        const deployCommandID = Config.deployCommandId;
        const undeployCommandID = Config.undeployCommandId;

        const registerCommand = async (name: string): Promise<void> => {
            consola.info(`Registering ${name} command`);

            const command = this.interactions.chatInput.get(name)!;

            const data: ApplicationCommandData = {
                name: command.config.name,
                description: command.config.description,
                options: command.config.options,
            };

            const applicationCommand =
                await this.application.commands.create(data);

            consola.info(
                `Command ${name} registered with ID ${applicationCommand?.id}`,
            );

            consola.info(
                `${StringHelper.capitalizeString(name)} command registered`,
            );
        };

        if (
            forceRegister ||
            !(await this.application.commands.fetch(deployCommandID))
        ) {
            await registerCommand("deploy");
        }

        if (
            forceRegister ||
            !(await this.application.commands.fetch(undeployCommandID))
        ) {
            await registerCommand("undeploy");
        }
    }
}
