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
import type {
    ButtonMeta,
    ContextMenuMeta,
    ModalMeta,
    SlashCommandMeta,
    SubcommandMeta,
} from "./meta";

/**
 * A top-level slash command.
 */
export interface ISlashCommandHandler {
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
    readonly meta: SlashCommandMeta;

    /**
     * Executes the command. Omit it for a command that only has subcommands.
     *
     * @param interaction The interaction that executes the command.
     */
    run?(interaction: ChatInputCommandInteraction): Promise<void>;

    /**
     * Runs before a subcommand of the command executes.
     *
     * @param interaction The interaction that executes the subcommand.
     * @returns Whether to continue executing the subcommand.
     */
    beforeSubcommand?(
        interaction: ChatInputCommandInteraction,
    ): Promise<boolean>;
}

/**
 * A subcommand group of a slash command.
 */
export interface ISubcommandGroupHandler {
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
     * @param interaction The interaction that executes the subcommand.
     * @returns Whether to continue executing the subcommand.
     */
    beforeSubcommand?(
        interaction: ChatInputCommandInteraction,
    ): Promise<boolean>;
}

/**
 * A subcommand of a slash command or of a subcommand group.
 */
export interface ISubcommandHandler {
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
     * @param interaction The interaction that executes the subcommand.
     */
    run(interaction: ChatInputCommandInteraction): Promise<void>;
}

/**
 * A user context menu command.
 */
export interface IUserContextMenuHandler {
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
     * @param interaction The interaction that executes the command.
     */
    run(interaction: UserContextMenuCommandInteraction): Promise<void>;
}

/**
 * A message context menu command.
 */
export interface IMessageContextMenuHandler {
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
     * @param interaction The interaction that executes the command.
     */
    run(interaction: MessageContextMenuCommandInteraction): Promise<void>;
}

/**
 * A button.
 */
export interface IButtonHandler {
    /**
     * Bot-specific metadata of the button.
     */
    readonly meta: ButtonMeta;

    /**
     * Handles a press of the button.
     *
     * @param interaction The interaction created by the press.
     */
    run(interaction: ButtonInteraction): Promise<void>;
}

/**
 * A modal.
 */
export interface IModalHandler {
    /**
     * Bot-specific metadata of the modal.
     */
    readonly meta: ModalMeta;

    /**
     * Handles a submission of the modal.
     *
     * @param interaction The interaction created by the submission.
     */
    run(interaction: ModalSubmitInteraction): Promise<void>;
}

/**
 * An autocomplete handler.
 */
export interface IAutocompleteHandler {
    /**
     * Responds to an autocomplete interaction.
     *
     * @param interaction The autocomplete interaction.
     */
    run(interaction: AutocompleteInteraction): Promise<void>;
}
