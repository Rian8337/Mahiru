import type { AutocompleteHandler } from "@structures/core/AutocompleteHandler";
import type { AutocompleteSubhandler } from "@structures/core/AutocompleteSubhandler";
import type { ButtonCommand } from "@structures/core/ButtonCommand";
import type { MessageContextMenuCommand } from "@structures/core/MessageContextMenuCommand";
import type { ModalCommand } from "@structures/core/ModalCommand";
import type { SlashCommand } from "@structures/core/SlashCommand";
import type { SlashSubcommand } from "@structures/core/SlashSubcommand";
import type { UserContextMenuCommand } from "@structures/core/UserContextMenuCommand";
import type { InteractionKind } from "../InteractionKind";

/**
 * A class-based handler that was found in a file, together with where it
 * belongs. The instance has not been checked yet: the router of its kind checks
 * that it has the members its interface needs.
 */
export type ClassHandlerEntry =
    | {
          readonly kind: InteractionKind.ChatInput;
          readonly file: string;
          readonly instance: unknown;

          /**
           * The name of the command, which is the name of its folder.
           */
          readonly name: string;
      }
    | {
          readonly kind: InteractionKind.SubcommandGroup;
          readonly file: string;
          readonly instance: unknown;

          /**
           * The name of the command that the group belongs to.
           */
          readonly command: string;

          /**
           * The key of the group, which is the name of its folder.
           */
          readonly key: string;
      }
    | {
          readonly kind: InteractionKind.Subcommand;
          readonly file: string;
          readonly instance: unknown;

          /**
           * The name of the command that the subcommand belongs to.
           */
          readonly command: string;

          /**
           * The key of the group that the subcommand belongs to, or `null` if it belongs to the command.
           */
          readonly groupKey: string | null;

          /**
           * The key of the subcommand, which is the name of its file.
           */
          readonly key: string;
      }
    | {
          // Context menu commands are keyed by the name of their builder.
          readonly kind:
              | InteractionKind.UserContextMenu
              | InteractionKind.MessageContextMenu;
          readonly file: string;
          readonly instance: unknown;
      }
    | {
          readonly kind: InteractionKind.Button | InteractionKind.ModalSubmit;
          readonly file: string;
          readonly instance: unknown;

          /**
           * The route of the component, which is the name of its file.
           */
          readonly name: string;
      }
    | {
          readonly kind: InteractionKind.Autocomplete;
          readonly level: "command";
          readonly file: string;
          readonly instance: unknown;

          /**
           * The name of the command, which is the name of the handler's folder.
           */
          readonly command: string;
      }
    | {
          readonly kind: InteractionKind.Autocomplete;
          readonly level: "group";
          readonly file: string;
          readonly instance: unknown;
          readonly command: string;
          readonly key: string;
      }
    | {
          readonly kind: InteractionKind.Autocomplete;
          readonly level: "subcommand";
          readonly file: string;
          readonly instance: unknown;
          readonly command: string;
          readonly groupKey: string | null;
          readonly key: string;
      };

/**
 * A legacy module that was found in a file, together with where it belongs.
 */
export type LegacyHandlerEntry =
    | {
          readonly kind: InteractionKind.ChatInput;
          readonly name: string;
          readonly module: SlashCommand;
      }
    | {
          readonly kind: InteractionKind.SubcommandGroup;
          readonly command: string;
          readonly key: string;
          readonly module: SlashSubcommand;
      }
    | {
          readonly kind: InteractionKind.Subcommand;
          readonly command: string;
          readonly groupKey: string | null;
          readonly key: string;
          readonly module: SlashSubcommand;
      }
    | {
          // Legacy context menu commands are keyed by their config name.
          readonly kind: InteractionKind.UserContextMenu;
          readonly module: UserContextMenuCommand;
      }
    | {
          readonly kind: InteractionKind.MessageContextMenu;
          readonly module: MessageContextMenuCommand;
      }
    | {
          readonly kind: InteractionKind.Button;
          readonly name: string;
          readonly module: ButtonCommand;
      }
    | {
          readonly kind: InteractionKind.ModalSubmit;
          readonly name: string;
          readonly module: ModalCommand;
      }
    | {
          readonly kind: InteractionKind.Autocomplete;
          readonly level: "command";
          readonly command: string;
          readonly module: AutocompleteHandler;
      }
    | {
          readonly kind: InteractionKind.Autocomplete;
          readonly level: "group";
          readonly command: string;
          readonly key: string;
          readonly module: AutocompleteSubhandler;
      }
    | {
          readonly kind: InteractionKind.Autocomplete;
          readonly level: "subcommand";
          readonly command: string;
          readonly groupKey: string | null;
          readonly key: string;
          readonly module: AutocompleteSubhandler;
      };
