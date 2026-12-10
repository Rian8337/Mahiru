/**
 * The IDs of the custom emojis that prefix messages, by message kind.
 */
export interface MessagePrefixEmojiIds {
    readonly accept: string;
    readonly reject: string;
    readonly warn: string;
}

/**
 * The prefix emoji IDs of the production bot.
 */
export const productionMessagePrefixEmojis: MessagePrefixEmojiIds = {
    accept: "1300047299548024942",
    reject: "1300047123554762772",
    warn: "1300047227116585020",
};

/**
 * The prefix emoji IDs of the debug bot.
 */
export const debugMessagePrefixEmojis: MessagePrefixEmojiIds = {
    accept: "1300058883364225104",
    reject: "1300058912279761011",
    warn: "1300058934811295846",
};
