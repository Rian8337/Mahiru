/**
 * Records messages at a severity level.
 */
export interface ILogger {
    /**
     * Records an informational message.
     *
     * @param message The message, which may contain format placeholders such as `%s`.
     * @param args The values for the placeholders.
     */
    info(message: string, ...args: unknown[]): void;

    /**
     * Records a message reporting that something succeeded.
     *
     * @param message The message, which may contain format placeholders such as `%s`.
     * @param args The values for the placeholders.
     */
    success(message: string, ...args: unknown[]): void;

    /**
     * Records a warning.
     *
     * @param message The message, which may contain format placeholders such as `%s`.
     * @param args The values for the placeholders.
     */
    warn(message: string, ...args: unknown[]): void;

    /**
     * Records an error.
     *
     * @param message The message, which may contain format placeholders such as `%s`.
     * @param args The values for the placeholders.
     */
    error(message: string, ...args: unknown[]): void;
}
