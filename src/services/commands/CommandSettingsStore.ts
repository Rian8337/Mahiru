import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { DisabledCommand } from "@structures/moderation/DisabledCommand";
import { Collection, type Snowflake } from "discord.js";
import type { ICommandSettingsStore } from "./ICommandSettingsStore";
import type { ILegacyCommandSettingsState } from "./ILegacyCommandSettingsState";

/**
 * An `ICommandSettingsStore` that keeps its settings in memory.
 */
@Injectable(dependencyTokens.commandSettingsStore)
export class CommandSettingsStore
    implements ICommandSettingsStore, ILegacyCommandSettingsState
{
    readonly channelDisabledCommands = new Collection<
        Snowflake,
        Collection<string, DisabledCommand>
    >();

    readonly guildDisabledCommands = new Collection<
        Snowflake,
        Collection<string, DisabledCommand>
    >();

    readonly globallyDisabledCommands = new Collection<string, number>();

    globalCommandCooldown = 0;

    get globalCooldown(): number {
        return this.globalCommandCooldown;
    }

    getGlobalCommandCooldown(commandName: string): number | undefined {
        return this.globallyDisabledCommands.get(commandName);
    }

    getGuildCommandCooldown(
        guildId: Snowflake,
        commandName: string,
    ): number | undefined {
        return this.guildDisabledCommands.get(guildId)?.get(commandName)
            ?.cooldown;
    }

    getChannelCommandCooldown(
        channelId: Snowflake,
        commandName: string,
    ): number | undefined {
        return this.channelDisabledCommands.get(channelId)?.get(commandName)
            ?.cooldown;
    }

    isCommandEnabled(
        commandName: string,
        guildId: Snowflake | null,
        channelId: Snowflake | null,
    ): boolean {
        // Hierarchy: global --> guild --> channel
        if (this.getGlobalCommandCooldown(commandName) === -1) {
            return false;
        }

        if (
            guildId !== null &&
            this.getGuildCommandCooldown(guildId, commandName) === -1
        ) {
            return false;
        }

        return (
            channelId === null ||
            this.getChannelCommandCooldown(channelId, commandName) !== -1
        );
    }
}
