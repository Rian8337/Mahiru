import type {
    AutocompleteInteraction,
    ButtonInteraction,
    ChatInputCommandInteraction,
    ContextMenuCommandBuilder,
    MessageContextMenuCommandInteraction,
    ModalSubmitInteraction,
    RESTPostAPIChatInputApplicationCommandsJSONBody,
    SharedNameAndDescription,
    SlashCommandSubcommandBuilder,
    SlashCommandSubcommandGroupBuilder,
    UserContextMenuCommandInteraction,
} from "discord.js";
import type { InteractionHandlerContext } from "./InteractionHandlerContext";
import type {
    ButtonMeta,
    ContextMenuMeta,
    ModalSubmitMeta,
    ChatInputMeta,
    SubcommandMeta,
} from "./meta";

/**
 * A top-level chat input command.
 */
export interface IChatInputInteractionHandler {
    /**
     * The definition of the command. Any `SlashCommandBuilder` chain is accepted,
     * including the narrowed builders returned by `addSubcommand` and the option
     * methods.
     */
    readonly data: SharedNameAndDescription & {
        toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
    };

    /**
     * Bot-specific metadata of the command.
     */
    readonly meta: ChatInputMeta;

    /**
     * Executes the command. Omit it for a command that only has subcommands.
     *
     * @param context The interaction that executes the command and its surrounding context.
     */
    run?(
        context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<void>;

    /**
     * Runs before a subcommand of the command executes.
     *
     * @param context The interaction that executes the subcommand and its surrounding context.
     * @returns Whether to continue executing the subcommand.
     */
    beforeSubcommand?(
        context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<boolean>;
}

/**
 * A subcommand group of a chat input command.
 */
export interface ISubcommandGroupInteractionHandler {
    /**
     * The definition of the subcommand group.
     */
    readonly data: SlashCommandSubcommandGroupBuilder;

    /**
     * Bot-specific metadata of the subcommand group.
     */
    readonly meta: SubcommandMeta;

    /**
     * Runs before a subcommand of the group executes.
     *
     * @param context The interaction that executes the subcommand and its surrounding context.
     * @returns Whether to continue executing the subcommand.
     */
    beforeSubcommand?(
        context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<boolean>;
}

/**
 * A subcommand of a chat input command or of a subcommand group.
 */
export interface ISubcommandInteractionHandler {
    /**
     * The definition of the subcommand.
     */
    readonly data: SlashCommandSubcommandBuilder;

    /**
     * Bot-specific metadata of the subcommand.
     */
    readonly meta: SubcommandMeta;

    /**
     * Executes the subcommand.
     *
     * @param context The interaction that executes the subcommand and its surrounding context.
     */
    run(
        context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<void>;
}

/**
 * A user context menu command.
 */
export interface IUserContextMenuInteractionHandler {
    /**
     * The definition of the context menu command.
     */
    readonly data: ContextMenuCommandBuilder;

    /**
     * Bot-specific metadata of the context menu command.
     */
    readonly meta: ContextMenuMeta;

    /**
     * Executes the context menu command.
     *
     * @param context The interaction that executes the command and its surrounding context.
     */
    run(
        context: InteractionHandlerContext<UserContextMenuCommandInteraction>,
    ): Promise<void>;
}

/**
 * A message context menu command.
 */
export interface IMessageContextMenuInteractionHandler {
    /**
     * The definition of the context menu command.
     */
    readonly data: ContextMenuCommandBuilder;

    /**
     * Bot-specific metadata of the context menu command.
     */
    readonly meta: ContextMenuMeta;

    /**
     * Executes the context menu command.
     *
     * @param context The interaction that executes the command and its surrounding context.
     */
    run(
        context: InteractionHandlerContext<MessageContextMenuCommandInteraction>,
    ): Promise<void>;
}

/**
 * A button.
 */
export interface IButtonInteractionHandler {
    /**
     * Bot-specific metadata of the button.
     */
    readonly meta: ButtonMeta;

    /**
     * Handles a press of the button.
     *
     * @param context The interaction created by the press and its surrounding context.
     */
    run(context: InteractionHandlerContext<ButtonInteraction>): Promise<void>;
}

/**
 * A modal submission.
 */
export interface IModalSubmitInteractionHandler {
    /**
     * Bot-specific metadata of the modal submission.
     */
    readonly meta: ModalSubmitMeta;

    /**
     * Handles a submission of the modal.
     *
     * @param context The interaction created by the submission and its surrounding context.
     */
    run(
        context: InteractionHandlerContext<ModalSubmitInteraction>,
    ): Promise<void>;
}

/**
 * An autocomplete handler.
 */
export interface IAutocompleteInteractionHandler {
    /**
     * Responds to an autocomplete interaction.
     *
     * @param context The autocomplete interaction and its surrounding context.
     */
    run(
        context: InteractionHandlerContext<AutocompleteInteraction>,
    ): Promise<void>;
}
