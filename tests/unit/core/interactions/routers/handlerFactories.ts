import type {
    IAutocompleteInteractionHandler,
    IButtonInteractionHandler,
    IChatInputInteractionHandler,
    IMessageContextMenuInteractionHandler,
    IModalSubmitInteractionHandler,
    ISubcommandGroupInteractionHandler,
    ISubcommandInteractionHandler,
    IUserContextMenuInteractionHandler,
} from "@core/interactions/handlers";
import { InteractionKind } from "@core/interactions/InteractionKind";
import type { ChatInputMeta, SubcommandMeta } from "@core/interactions/meta";
import type { IInteractionRouter } from "@core/interactions/routers/IInteractionRouter";
import { CommandCategory } from "@enums/core/CommandCategory";
import type { ButtonCommand } from "@structures/core/ButtonCommand";
import type { CachedAutocompleteHandler } from "@structures/core/CachedAutocompleteHandler";
import type { CachedSlashCommand } from "@structures/core/CachedSlashCommand";
import type { ContextMenuCommand } from "@structures/core/ContextMenuCommand";
import type { MessageContextMenuCommand } from "@structures/core/MessageContextMenuCommand";
import type { ModalCommand } from "@structures/core/ModalCommand";
import type { SlashSubcommand } from "@structures/core/SlashSubcommand";
import type { UserContextMenuCommand } from "@structures/core/UserContextMenuCommand";
import {
    ApplicationCommandType,
    Collection,
    ContextMenuCommandBuilder,
    SlashCommandBuilder,
    SlashCommandSubcommandBuilder,
    SlashCommandSubcommandGroupBuilder,
} from "discord.js";
import { vi } from "vitest";

/**
 * Creates a legacy chat input command, shaped like the entries the loader
 * stores in `client.interactions.chatInput`.
 *
 * @param name The command name.
 * @param config Overrides for the command's `config`. Defaults to a
 * description of `"The <name> command."`, no options and no examples.
 * @returns The command, in the general category, with empty subcommand and
 * subcommand group collections. `run` is a `vi.fn` that resolves.
 */
export function createLegacyCommand(
    name: string,
    config: Partial<CachedSlashCommand["config"]> = {},
): CachedSlashCommand {
    return {
        category: CommandCategory.general,
        config: {
            name,
            description: `The ${name} command.`,
            options: [],
            example: [],
            ...config,
        },
        run: vi.fn(async () => undefined),
        subcommandGroups: new Collection(),
        subcommands: new Collection(),
    };
}

/**
 * Creates a legacy subcommand or subcommand group module.
 *
 * @param config The module's `config`, such as permissions or cooldown.
 * Omit it for a module without one.
 * @returns The module. `run` is a `vi.fn` that resolves.
 */
export function createLegacySubcommand(
    config?: SlashSubcommand["config"],
): SlashSubcommand {
    return { run: vi.fn(async () => undefined), config };
}

/**
 * Creates a legacy button module.
 *
 * @param config The module's `config`. Omit it for a module without one.
 * @returns The module. `run` is a `vi.fn` that resolves.
 */
export function createLegacyButton(
    config?: ButtonCommand["config"],
): ButtonCommand {
    return { run: vi.fn(async () => undefined), config };
}

/**
 * Creates a legacy modal submit module.
 *
 * @param config The module's `config`. Omit it for a module without one.
 * @returns The module. `run` is a `vi.fn` that resolves.
 */
export function createLegacyModal(
    config?: ModalCommand["config"],
): ModalCommand {
    return { run: vi.fn(async () => undefined), config };
}

/**
 * Creates a legacy context menu module that can be stored as either a user or
 * a message context menu.
 *
 * @param name The context menu name.
 * @param cooldown The cooldown in seconds. Omit it for no cooldown.
 * @returns The module. `run` is a `vi.fn` that resolves.
 */
export function createLegacyContextMenu(
    name: string,
    cooldown?: number,
): ContextMenuCommand & MessageContextMenuCommand & UserContextMenuCommand {
    return { run: vi.fn(async () => undefined), config: { name, cooldown } };
}

/**
 * Creates a legacy autocomplete handler, shaped like the entries the loader
 * stores in `client.interactions.autocomplete`.
 *
 * @param name The name of the command the handler belongs to.
 * @returns The handler, with empty subcommand and subcommand group
 * collections. `run` is a `vi.fn` that resolves.
 */
export function createLegacyAutocomplete(
    name: string,
): CachedAutocompleteHandler {
    return {
        run: vi.fn(async () => undefined),
        config: { name },
        subcommandGroups: new Collection(),
        subcommands: new Collection(),
    };
}

/**
 * Creates a class-model chat input command handler.
 *
 * @param name The command name, used for the default builder.
 * @param options Optional overrides:
 * - `meta`: merged over a general-category meta with no examples.
 * - `run`: the handler's `run`. Omit it for a command that only has
 *   subcommands.
 * - `data`: a builder to use instead of the default one named `name`, e.g. to
 *   test a builder name that differs from its folder.
 * @returns The handler.
 */
export function createChatInputHandler(
    name: string,
    options: {
        meta?: Partial<ChatInputMeta>;
        run?: IChatInputInteractionHandler["run"];
        data?: IChatInputInteractionHandler["data"];
    } = {},
): IChatInputInteractionHandler {
    return {
        data:
            options.data ??
            new SlashCommandBuilder().setName(name).setDescription("Command."),
        meta: {
            category: CommandCategory.general,
            examples: [],
            ...options.meta,
        },
        run: options.run,
    };
}

/**
 * Creates a class-model subcommand group handler.
 *
 * @param name The group name, used for its builder.
 * @param meta The group's meta. Defaults to no meta.
 * @returns The handler, without `beforeSubcommand`.
 */
export function createGroupHandler(
    name: string,
    meta: SubcommandMeta = {},
): ISubcommandGroupInteractionHandler {
    return {
        data: new SlashCommandSubcommandGroupBuilder()
            .setName(name)
            .setDescription("Group."),
        meta,
    };
}

/**
 * Creates a class-model subcommand handler.
 *
 * @param name The subcommand name, used for its builder.
 * @param meta The subcommand's meta. Defaults to no meta.
 * @param run The subcommand's `run`. Defaults to one that resolves.
 * @returns The handler.
 */
export function createSubcommandHandler(
    name: string,
    meta: SubcommandMeta = {},
    run: ISubcommandInteractionHandler["run"] = async () => undefined,
): ISubcommandInteractionHandler {
    return {
        data: new SlashCommandSubcommandBuilder()
            .setName(name)
            .setDescription("Subcommand."),
        meta,
        run,
    };
}

/**
 * Creates a class-model user context menu handler.
 *
 * @param name The context menu name, used for its builder.
 * @param builderType The builder's command type. Defaults to `User`; pass
 * `Message` to test a builder type that doesn't match the handler kind.
 * @returns The handler, with no meta and a `run` that resolves.
 */
export function createUserContextMenuHandler(
    name: string,
    builderType:
        | ApplicationCommandType.User
        | ApplicationCommandType.Message = ApplicationCommandType.User,
): IUserContextMenuInteractionHandler {
    return {
        data: new ContextMenuCommandBuilder()
            .setName(name)
            .setType(builderType),
        meta: {},
        run: async () => undefined,
    };
}

/**
 * Creates a class-model message context menu handler.
 *
 * @param name The context menu name, used for its builder.
 * @param builderType The builder's command type. Defaults to `Message`; pass
 * `User` to test a builder type that doesn't match the handler kind.
 * @returns The handler, with no meta and a `run` that resolves.
 */
export function createMessageContextMenuHandler(
    name: string,
    builderType:
        | ApplicationCommandType.User
        | ApplicationCommandType.Message = ApplicationCommandType.Message,
): IMessageContextMenuInteractionHandler {
    return {
        data: new ContextMenuCommandBuilder()
            .setName(name)
            .setType(builderType),
        meta: {},
        run: async () => undefined,
    };
}

/**
 * Adds a class-model chat input command to a router, as the loader would for
 * the command folder `name`.
 *
 * @param router The router to add to.
 * @param name The command name, as derived from its folder.
 * @param instance The handler.
 */
export function addChatInput(
    router: IInteractionRouter,
    name: string,
    instance: IChatInputInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.ChatInput,
        file: `commands/${name}.js`,
        name,
        instance,
    });
}

/**
 * Adds a class-model subcommand group to a router, as the loader would for a
 * file in the command's `subcommandGroups` folder.
 *
 * @param router The router to add to.
 * @param command The parent command name.
 * @param key The group key, as derived from its file name.
 * @param instance The handler.
 */
export function addSubcommandGroup(
    router: IInteractionRouter,
    command: string,
    key: string,
    instance: ISubcommandGroupInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.SubcommandGroup,
        file: `commands/${key}.js`,
        command,
        key,
        instance,
    });
}

/**
 * Adds a class-model subcommand to a router, as the loader would for a file in
 * the command's `subcommands` folder.
 *
 * @param router The router to add to.
 * @param command The parent command name.
 * @param groupKey The key of the subcommand's group, or `null` if it has none.
 * @param key The subcommand key, as derived from its file name (see
 * `buildSubcommandKey`).
 * @param instance The handler.
 */
export function addSubcommand(
    router: IInteractionRouter,
    command: string,
    groupKey: string | null,
    key: string,
    instance: ISubcommandInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.Subcommand,
        file: `commands/${key}.js`,
        command,
        groupKey,
        key,
        instance,
    });
}

/**
 * Adds a class-model user context menu to a router. The router keys it by its
 * builder's name.
 *
 * @param router The router to add to.
 * @param instance The handler.
 */
export function addUserContextMenu(
    router: IInteractionRouter,
    instance: IUserContextMenuInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.UserContextMenu,
        file: "contextmenus/user/x.js",
        instance,
    });
}

/**
 * Adds a class-model message context menu to a router. The router keys it by
 * its builder's name.
 *
 * @param router The router to add to.
 * @param instance The handler.
 */
export function addMessageContextMenu(
    router: IInteractionRouter,
    instance: IMessageContextMenuInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.MessageContextMenu,
        file: "contextmenus/message/x.js",
        instance,
    });
}

/**
 * Adds a class-model button handler to a router, as the loader would for the
 * file `name`.
 *
 * @param router The router to add to.
 * @param name The button name, matched against the custom ID's route.
 * @param instance The handler.
 */
export function addButton(
    router: IInteractionRouter,
    name: string,
    instance: IButtonInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.Button,
        file: `buttons/${name}.js`,
        name,
        instance,
    });
}

/**
 * Adds a class-model modal submit handler to a router, as the loader would for
 * the file `name`.
 *
 * @param router The router to add to.
 * @param name The modal name, matched against the custom ID's route.
 * @param instance The handler.
 */
export function addModalSubmit(
    router: IInteractionRouter,
    name: string,
    instance: IModalSubmitInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.ModalSubmit,
        file: `modals/${name}.js`,
        name,
        instance,
    });
}

/**
 * Adds a class-model autocomplete handler for a whole command to a router.
 *
 * @param router The router to add to.
 * @param command The command name.
 * @param instance The handler.
 */
export function addAutocomplete(
    router: IInteractionRouter,
    command: string,
    instance: IAutocompleteInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.Autocomplete,
        level: "command",
        file: `autocomplete/${command}.js`,
        command,
        instance,
    });
}

/**
 * Adds a class-model autocomplete handler for a subcommand group to a router.
 *
 * @param router The router to add to.
 * @param command The parent command name.
 * @param key The group key, as derived from its file name.
 * @param instance The handler.
 */
export function addAutocompleteGroup(
    router: IInteractionRouter,
    command: string,
    key: string,
    instance: IAutocompleteInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.Autocomplete,
        level: "group",
        file: `autocomplete/${key}.js`,
        command,
        key,
        instance,
    });
}

/**
 * Adds a class-model autocomplete handler for a subcommand to a router.
 *
 * @param router The router to add to.
 * @param command The parent command name.
 * @param groupKey The key of the subcommand's group, or `null` if it has none.
 * @param key The subcommand key, as derived from its file name.
 * @param instance The handler.
 */
export function addAutocompleteSubcommand(
    router: IInteractionRouter,
    command: string,
    groupKey: string | null,
    key: string,
    instance: IAutocompleteInteractionHandler,
): void {
    router.addHandler({
        kind: InteractionKind.Autocomplete,
        level: "subcommand",
        file: `autocomplete/${key}.js`,
        command,
        groupKey,
        key,
        instance,
    });
}
