import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IConfigService } from "@services/config/IConfigService";
import { StringHelper } from "@utils/helpers/StringHelper";
import { bold, formatEmoji } from "discord.js";
import { inject } from "@dependencies/inject";
import type { IMessageFormatter } from "./IMessageFormatter";
import {
    debugMessagePrefixEmojis,
    productionMessagePrefixEmojis,
    type MessagePrefixEmojiIds,
} from "./messagePrefixEmojis";

/**
 * An `IMessageFormatter` that prefixes messages with the emojis of the bot
 * that is running, which depend on whether it runs in debug mode.
 */
@Injectable(dependencyTokens.messageFormatter)
export class MessageFormatter implements IMessageFormatter {
    constructor(
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
    ) {}

    formatAccept(content: string, ...args: string[]): string {
        return this.formatPrefixed(content, this.emojiIds.accept, ...args);
    }

    formatReject(content: string, ...args: string[]): string {
        return this.formatPrefixed(content, this.emojiIds.reject, ...args);
    }

    formatWarn(content: string, ...args: string[]): string {
        return this.formatPrefixed(content, this.emojiIds.warn, ...args);
    }

    // The flag is read on every call, so a change of mode is seen at once.
    private get emojiIds(): MessagePrefixEmojiIds {
        return this.config.isDebug
            ? debugMessagePrefixEmojis
            : productionMessagePrefixEmojis;
    }

    private formatPrefixed(
        content: string,
        emojiId: string,
        ...args: string[]
    ): string {
        return `${formatEmoji(emojiId)} ${bold(
            `| ${StringHelper.formatString(content, ...args)}`,
        )}`;
    }
}
