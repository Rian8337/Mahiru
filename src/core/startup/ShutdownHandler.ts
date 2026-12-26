import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ILogger } from "@services/logging/ILogger";
import { inject } from "@dependencies/inject";
import { DisposeOutcome, type IResourceDisposer } from "./IResourceDisposer";
import type { IShutdownHandler } from "./IShutdownHandler";

@Injectable(dependencyTokens.shutdownHandler)
export class ShutdownHandler implements IShutdownHandler {
    private isShuttingDown = false;

    constructor(
        @inject(dependencyTokens.resourceDisposableStack)
        private readonly resourceDisposableStack: AsyncDisposableStack,
        @inject(dependencyTokens.resourceDisposer)
        private readonly resourceDisposer: IResourceDisposer,
        @inject(dependencyTokens.processExit)
        private readonly exit: (code: number) => void,
        @inject(dependencyTokens.shutdownTimeoutMs)
        private readonly timeoutMs: number,
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    handleSignal(signal: string) {
        if (this.isShuttingDown) {
            return;
        }

        this.isShuttingDown = true;

        this.logger.info("Received %s, shutting down", signal);

        this.resourceDisposer
            .disposeWithin(this.resourceDisposableStack, this.timeoutMs)
            .then((result) => {
                switch (result.outcome) {
                    case DisposeOutcome.Disposed:
                        this.logger.success("Shutdown complete");
                        this.exit(0);
                        break;

                    case DisposeOutcome.Failed:
                        this.logger.error(
                            "Failed to dispose resources",
                            result.error,
                        );
                        this.exit(1);
                        break;

                    case DisposeOutcome.TimedOut:
                        this.logger.error(
                            "Shutdown did not finish within %d ms",
                            this.timeoutMs,
                        );
                        this.exit(1);
                        break;

                    default: {
                        const unknownResult: never = result;

                        throw new Error(
                            `Unknown dispose result: ${JSON.stringify(unknownResult)}`,
                        );
                    }
                }
            })
            .catch((e: unknown) => {
                // Whatever went wrong, the process must still exit, so a failing
                // logger must not get in the way of that.
                try {
                    this.logger.error("Shutdown failed unexpectedly", e);
                } catch {
                    // Nothing left to report to.
                }

                this.exit(1);
            });
    }
}
