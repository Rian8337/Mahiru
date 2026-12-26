import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Snowflake } from "discord.js";
import { inject } from "tsyringe";
import type { IDiscordGateway } from "./IDiscordGateway";

// The part of the Discord client that the gateway uses. It is narrow so that
// tests can pass a plain object, while a real `Bot` is still assignable to it.
interface GatewayClient {
    readonly ws: { readonly ping: number };
    emit(event: "error", error: Error): boolean;
    readonly guilds: {
        fetch(guildId: Snowflake): Promise<{
            readonly roles: {
                fetch(roleId: Snowflake): Promise<{
                    readonly members: ReadonlyMap<Snowflake, unknown>;
                } | null>;
            };
        }>;
    };
}

/**
 * An `IDiscordGateway` that talks to the Discord client.
 */
@Injectable(dependencyTokens.discordGateway)
export class DiscordGateway implements IDiscordGateway {
    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: GatewayClient,
    ) {}

    getWebSocketPing(): number {
        return Math.abs(this.client.ws.ping);
    }

    reportError(error: unknown): void {
        this.client.emit(
            "error",
            error instanceof Error ? error : new Error(String(error)),
        );
    }

    async getRoleMemberIds(
        guildId: Snowflake,
        roleId: Snowflake,
    ): Promise<Snowflake[]> {
        const guild = await this.client.guilds.fetch(guildId);
        const role = await guild.roles.fetch(roleId).catch(() => null);

        return role ? [...role.members.keys()] : [];
    }
}
