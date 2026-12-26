import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IDiscordGateway } from "@discord/IDiscordGateway";
import type { IDatabaseHealthRepository } from "@repositories/IDatabaseHealthRepository";
import type { IDroidServerHealthClient } from "@services/droid/IDroidServerHealthClient";
import { HelperFunctions } from "@utils/helpers/HelperFunctions";
import { inject } from "@dependencies/inject";
import type { IPingService, PingLatencies } from "./IPingService";

/**
 * An `IPingService` that times the backends' own health checks.
 */
@Injectable(dependencyTokens.pingService)
export class PingService implements IPingService {
    constructor(
        @inject(dependencyTokens.databaseHealthRepository)
        private readonly databaseHealth: IDatabaseHealthRepository,
        @inject(dependencyTokens.droidServerHealthClient)
        private readonly droidServer: IDroidServerHealthClient,
        @inject(dependencyTokens.discordGateway)
        private readonly gateway: IDiscordGateway,
    ) {}

    async measureLatencies(): Promise<PingLatencies> {
        const [droidServer, elainaDb, aliceDb] = await Promise.all([
            HelperFunctions.getFunctionExecutionTime(() =>
                this.droidServer.ping(),
            ),
            HelperFunctions.getFunctionExecutionTime(() =>
                this.databaseHealth.pingElainaDb(),
            ),
            HelperFunctions.getFunctionExecutionTime(() =>
                this.databaseHealth.pingAliceDb(),
            ),
        ]);

        return {
            discordWs: this.gateway.getWebSocketPing(),
            droidServer: Math.round(droidServer),
            elainaDb: Math.round(elainaDb),
            aliceDb: Math.round(aliceDb),
        };
    }
}
