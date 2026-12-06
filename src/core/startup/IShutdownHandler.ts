/**
 * Shuts the bot down when the process is signaled.
 */
export interface IShutdownHandler {
    /**
     * Disposes the bot's resources, then exits the process with code 0. It
     * exits with code 1 instead if disposing fails or takes too long.
     *
     * Once shutdown has started, further calls do nothing.
     *
     * @param signal The name of the signal received.
     */
    handleSignal(signal: string): void;
}
