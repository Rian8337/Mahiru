/**
 * The kinds of interaction handler.
 */
export enum InteractionKind {
    SlashCommand,
    SubcommandGroup,
    Subcommand,
    UserContextMenu,
    MessageContextMenu,
    Button,
    Modal,
    Autocomplete,
}
