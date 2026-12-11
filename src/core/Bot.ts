import {
    ApplicationCommandData,
    ApplicationCommandType,
    Client,
    Collection,
    GatewayIntentBits,
    Partials,
} from "discord.js";
import consola from "consola";
import { EventUtil } from "@structures/core/EventUtil";
import { StringHelper } from "@utils/helpers/StringHelper";
import { Manager } from "@utils/base/Manager";
import { BotInteractions } from "@structures/core/BotInteractions";
import type { IInteractionLookup } from "@core/interactions/IInteractionRegistry";
import type { IConfigService } from "@services/config/IConfigService";

/**
 * The Discord client of the bot.
 *
 * Constructing it does not log in. Call `login` once the bot is wired up, and
 * dispose it to destroy the client.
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
     * Registers deploy and undeploy commands to register other commands.
     *
     * A command's definition comes from the registry if a class-based handler
     * defines it, and from the legacy `interactions` otherwise.
     *
     * @param registry The registry to ask for the definitions of class-based commands.
     * @param commandIds The IDs of the deploy and undeploy commands.
     * @param forceRegister Whether to force register the commands.
     */
    async registerDeployCommands(
        registry: IInteractionLookup,
        commandIds: Pick<
            IConfigService,
            "deployCommandId" | "undeployCommandId"
        >,
        forceRegister?: boolean,
    ): Promise<void> {
        const deployCommandID = commandIds.deployCommandId;
        const undeployCommandID = commandIds.undeployCommandId;

        const registerCommand = async (name: string): Promise<void> => {
            consola.info(`Registering ${name} command`);

            const data =
                registry.getApplicationCommandJSON(
                    name,
                    ApplicationCommandType.ChatInput,
                ) ?? this.buildLegacyApplicationCommandData(name);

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

    private buildLegacyApplicationCommandData(
        name: string,
    ): ApplicationCommandData {
        const command = this.interactions.chatInput.get(name)!;

        return {
            name: command.config.name,
            description: command.config.description,
            options: command.config.options,
        };
    }
}
