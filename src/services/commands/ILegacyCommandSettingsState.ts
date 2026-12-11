import type { DisabledCommand } from "@structures/moderation/DisabledCommand";
import type { Collection, Snowflake } from "discord.js";

/**
 * The mutable command settings, for `CommandUtilManager` only. Other code
 * should read them through `ICommandSettingsStore`.
 */
export interface ILegacyCommandSettingsState {
    /**
     * The commands that are disabled in channels, mapped by channel ID.
     */
    readonly channelDisabledCommands: Collection<
        Snowflake,
        Collection<string, DisabledCommand>
    >;

    /**
     * The commands that are disabled in guilds, mapped by guild ID.
     */
    readonly guildDisabledCommands: Collection<
        Snowflake,
        Collection<string, DisabledCommand>
    >;

    /**
     * The commands that are globally disabled, mapped by their name.
     */
    readonly globallyDisabledCommands: Collection<string, number>;

    /**
     * The global cooldown for all commands, in seconds.
     */
    globalCommandCooldown: number;
}
