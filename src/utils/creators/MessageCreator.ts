import { Config } from "@core/Config";
import {
    debugMessagePrefixEmojis,
    productionMessagePrefixEmojis,
} from "@discord/messagePrefixEmojis";
import { StringHelper } from "@utils/helpers/StringHelper";
import { bold, formatEmoji } from "discord.js";

/**
 * A utility to create messages that will be sent to the user.
 */
export abstract class MessageCreator {
    // These are getters so that `Config.isDebug` is read at call time, not while the module loads.
    private static get acceptPrefix(): string {
        return formatEmoji(this.getPrefixEmojiIds().accept);
    }

    private static get rejectPrefix(): string {
        return formatEmoji(this.getPrefixEmojiIds().reject);
    }

    private static get warnPrefix(): string {
        return formatEmoji(this.getPrefixEmojiIds().warn);
    }

    private static getPrefixEmojiIds() {
        return Config.isDebug
            ? debugMessagePrefixEmojis
            : productionMessagePrefixEmojis;
    }

    /**
     * Creates a message indicating a success to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createAccept(content: string, ...args: string[]): string {
        return this.createPrefixedMessage(content, this.acceptPrefix, ...args);
    }

    /**
     * Creates a message indicating a rejection to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createReject(content: string, ...args: string[]): string {
        return this.createPrefixedMessage(content, this.rejectPrefix, ...args);
    }

    /**
     * Creates a message indicating a warning to be sent to the user.
     *
     * @param content The content of the message. This will automatically be formatted.
     * @param args Additional arguments to format the content of the message.
     * @returns The message to be sent to the user.
     */
    static createWarn(content: string, ...args: string[]): string {
        return this.createPrefixedMessage(content, this.warnPrefix, ...args);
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
