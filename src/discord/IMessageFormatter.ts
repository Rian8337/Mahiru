/**
 * Formats the messages that are sent to users, each with a prefix that shows
 * what kind of message it is.
 */
export interface IMessageFormatter {
    /**
     * Formats a message that indicates a success.
     *
     * @param content The content of the message. `%s` placeholders are replaced by `args`.
     * @param args The values for the placeholders of `content`.
     * @returns The message to send to the user.
     * @throws If the number of `args` differs from the number of placeholders.
     */
    formatAccept(content: string, ...args: string[]): string;

    /**
     * Formats a message that indicates a rejection.
     *
     * @param content The content of the message. `%s` placeholders are replaced by `args`.
     * @param args The values for the placeholders of `content`.
     * @returns The message to send to the user.
     * @throws If the number of `args` differs from the number of placeholders.
     */
    formatReject(content: string, ...args: string[]): string;

    /**
     * Formats a message that indicates a warning.
     *
     * @param content The content of the message. `%s` placeholders are replaced by `args`.
     * @param args The values for the placeholders of `content`.
     * @returns The message to send to the user.
     * @throws If the number of `args` differs from the number of placeholders.
     */
    formatWarn(content: string, ...args: string[]): string;
}
