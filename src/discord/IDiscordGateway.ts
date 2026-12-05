/**
 * Gives access to the Discord connection.
 */
export interface IDiscordGateway {
    /**
     * Gets the websocket ping to Discord.
     *
     * @returns The ping in milliseconds, always non-negative.
     */
    getWebSocketPing(): number;

    /**
     * Reports an error to the Discord client's error handling.
     *
     * Values that are not an `Error` are converted to one.
     *
     * @param error The error to report.
     */
    reportError(error: unknown): void;
}
