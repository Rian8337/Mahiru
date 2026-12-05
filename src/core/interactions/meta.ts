import type { CommandCategory } from "@enums/core/CommandCategory";
import type { Permission } from "@core/interactions/Permission";

/**
 * A usage example of a slash command.
 */
export interface CommandExample {
    /**
     * The command usage example that will give the desired output outlined in description.
     */
    readonly command: string;

    /**
     * The arguments of the command.
     */
    readonly arguments?: {
        /**
         * The name of the argument.
         */
        readonly name: string;

        /**
         * The value of the argument.
         */
        readonly value: string | number | boolean;
    }[];

    /**
     * The description about what the command usage example will do.
     */
    readonly description: string;
}

/**
 * Bot-specific metadata of a slash command.
 */
export interface SlashCommandMeta {
    /**
     * The category of the command.
     */
    readonly category: CommandCategory;

    /**
     * The usage examples of the command.
     */
    readonly examples: readonly CommandExample[];

    /**
     * The permissions the command requires.
     */
    readonly permissions?: Permission[];

    /**
     * The cooldown of the command, in seconds.
     */
    readonly cooldown?: number;

    /**
     * Whether to reply to the execution in private (only the executor can see it).
     */
    readonly replyEphemeral?: boolean;

    /**
     * Whether to instantly defer the interaction when running in debug mode.
     * Defaults to `true`.
     */
    readonly instantDeferInDebug?: boolean;
}

/**
 * Bot-specific metadata of a subcommand or subcommand group.
 */
export type SubcommandMeta = Pick<
    SlashCommandMeta,
    "permissions" | "cooldown" | "replyEphemeral" | "instantDeferInDebug"
>;

/**
 * Bot-specific metadata of a user or message context menu command.
 */
export type ContextMenuMeta = Pick<
    SlashCommandMeta,
    "cooldown" | "replyEphemeral" | "instantDeferInDebug"
>;

/**
 * Bot-specific metadata of a button.
 */
export type ButtonMeta = ContextMenuMeta;

/**
 * Bot-specific metadata of a modal.
 */
export type ModalMeta = Pick<
    SlashCommandMeta,
    "replyEphemeral" | "instantDeferInDebug"
>;
