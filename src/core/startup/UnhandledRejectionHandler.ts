import type { IDiscordGateway } from "@discord/IDiscordGateway";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ILogger } from "@services/logging/ILogger";
import { inject } from "@dependencies/inject";
import type { IUnhandledRejectionHandler } from "./IUnhandledRejectionHandler";

@Injectable(dependencyTokens.unhandledRejectionHandler)
export class UnhandledRejectionHandler implements IUnhandledRejectionHandler {
    constructor(
        @inject(dependencyTokens.discordGateway)
        private readonly discordGateway: IDiscordGateway,
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    handleRejection(reason: unknown) {
        try {
            this.discordGateway.reportError(reason);
        } catch (reportingError) {
            try {
                this.logger.error(
                    "Failed to report an unhandled rejection",
                    reason,
                    reportingError,
                );
            } catch {
                // Nothing may escape into the process, and there is nothing
                // left to report to.
            }
        }
    }
}
