import { getContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { StringHelper } from "@utils/helpers/StringHelper";
import { bold } from "discord.js";

/**
 * A utility to create messages that will be sent to the user.
 */
export abstract class MessageCreator {
    /**
     * Creates a message indicating a success to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createAccept(content: string, ...args: string[]): string {
        return getContainer()
            .resolve(dependencyTokens.messageFormatter)
            .formatAccept(content, ...args);
    }

    /**
     * Creates a message indicating a rejection to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createReject(content: string, ...args: string[]): string {
        return getContainer()
            .resolve(dependencyTokens.messageFormatter)
            .formatReject(content, ...args);
    }

    /**
     * Creates a message indicating a warning to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createWarn(content: string, ...args: string[]): string {
        return getContainer()
            .resolve(dependencyTokens.messageFormatter)
            .formatWarn(content, ...args);
    }

    /**
     * Creates a custom prefixed message to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param prefix The prefix of the message.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createPrefixedMessage(
        content: string,
        prefix: string,
        ...args: string[]
    ): string {
        return `${prefix} ${bold(
            `| ${StringHelper.formatString(content, ...args)}`,
        )}`;
    }
}
