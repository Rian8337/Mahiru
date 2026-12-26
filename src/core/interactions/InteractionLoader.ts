import type { Bot } from "@core/Bot";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ILogger } from "@services/logging/ILogger";
import { inject } from "@dependencies/inject";
import { loadCommonJsModule } from "@core/loadCommonJsModule";
import type { AutocompleteHandler } from "@structures/core/AutocompleteHandler";
import type { AutocompleteSubhandler } from "@structures/core/AutocompleteSubhandler";
import type { ButtonCommand } from "@structures/core/ButtonCommand";
import type { MessageContextMenuCommand } from "@structures/core/MessageContextMenuCommand";
import type { ModalCommand } from "@structures/core/ModalCommand";
import type { SlashCommand } from "@structures/core/SlashCommand";
import type { SlashSubcommand } from "@structures/core/SlashSubcommand";
import type { UserContextMenuCommand } from "@structures/core/UserContextMenuCommand";
import { lstat, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import type { DependencyContainer } from "tsyringe";
import type { IInteractionLoader } from "./IInteractionLoader";
import { getInteractionKind } from "./decorators";
import { InteractionKind } from "./InteractionKind";
import type {
    IInteractionRegistration,
    IInteractionRegistry,
} from "./IInteractionRegistry";
import type {
    ClassHandlerEntry,
    LegacyHandlerEntry,
} from "./routers/HandlerEntry";

type HandlerConstructor = new (...args: never[]) => unknown;

interface LoadContext {
    readonly root: string;
    readonly container: DependencyContainer;
    readonly registry: IInteractionRegistration;
    readonly logger: ILogger;
}

function findHandlerClasses(exported: unknown): HandlerConstructor[] {
    if (typeof exported !== "object" || exported === null) {
        return [];
    }

    return Object.values(exported).filter(
        (value): value is HandlerConstructor =>
            getInteractionKind(value) !== undefined,
    );
}

function describeFile(context: LoadContext, file: string): string {
    return relative(context.root, file).split(sep).join("/");
}

// Hands a loaded module to the registry as a legacy module, or, if it exports a
// handler class of the expected kind, as a class-based handler. The class is
// registered into the container as a singleton and resolved, so that its
// constructor dependencies are injected. Returns whether the module was
// handed over.
function addModule(
    context: LoadContext,
    file: string,
    exported: unknown,
    expectedKind: InteractionKind,
    buildLegacyEntry: () => LegacyHandlerEntry,
    buildClassEntry: (instance: unknown, file: string) => ClassHandlerEntry,
): boolean {
    const classes = findHandlerClasses(exported);

    if (classes.length === 0) {
        context.registry.addLegacy(buildLegacyEntry());

        return true;
    }

    const location = describeFile(context, file);

    if (classes.length > 1) {
        context.registry.recordLoadError(
            `${location} exports more than one handler class.`,
        );

        return false;
    }

    const [handlerClass] = classes;
    const kind = getInteractionKind(handlerClass);

    if (kind !== expectedKind) {
        context.registry.recordLoadError(
            `${location} contains a ${kind === undefined ? "unknown" : InteractionKind[kind]} handler, but a ${InteractionKind[expectedKind]} handler belongs there.`,
        );

        return false;
    }

    context.container.registerSingleton(handlerClass);

    context.registry.addHandler(
        buildClassEntry(context.container.resolve(handlerClass), location),
    );

    return true;
}

// Lists a folder's entries, or nothing if the folder does not exist. Any other
// failure, such as a permission error, is not hidden as an empty folder.
async function readOptionalDirectory(path: string): Promise<string[]> {
    try {
        return await readdir(path);
    } catch (e) {
        if (e instanceof Error && Reflect.get(e, "code") === "ENOENT") {
            return [];
        }

        throw e;
    }
}

async function listModuleFiles(path: string): Promise<string[]> {
    return (await readdir(path)).filter((v) => v.endsWith(".js"));
}

async function listSubcommandFiles(path: string): Promise<string[]> {
    const files: string[] = [];

    for (const entry of (await readOptionalDirectory(path)).filter((v) =>
        v.endsWith(".js"),
    )) {
        if (!(await lstat(join(path, entry))).isDirectory()) {
            files.push(entry);
        }
    }

    return files;
}

function removeExtension(fileName: string): string {
    return fileName.substring(0, fileName.length - 3);
}

async function loadChatInputs(context: LoadContext): Promise<void> {
    context.logger.info("Loading slash commands");

    const commandPath = join(context.root, "commands");

    let i = 0;

    for (const folder of await readdir(commandPath)) {
        context.logger.info("%d. Loading folder %s", ++i, folder);

        let j = 0;

        for (const name of await readdir(join(commandPath, folder))) {
            context.logger.success("%d.%d. %s loaded", i, ++j, name);

            const directory = join(commandPath, folder, name);
            const file = join(directory, name);
            const exported = loadCommonJsModule<SlashCommand>(file);

            const isAdded = addModule(
                context,
                file,
                exported,
                InteractionKind.ChatInput,
                () => ({
                    kind: InteractionKind.ChatInput,
                    name,
                    module: exported,
                }),
                (instance, location) => ({
                    kind: InteractionKind.ChatInput,
                    file: location,
                    name,
                    instance,
                }),
            );

            if (isAdded) {
                await loadChatInputGroups(context, name, directory);
                await loadChatInputSubcommands(context, name, null, directory);
            }
        }
    }
}

async function loadChatInputGroups(
    context: LoadContext,
    command: string,
    directory: string,
): Promise<void> {
    const groupsPath = join(directory, "subcommandGroups");

    for (const key of await readOptionalDirectory(groupsPath)) {
        const groupDirectory = join(groupsPath, key);
        const file = join(groupDirectory, key);
        const exported = loadCommonJsModule<SlashSubcommand>(file);

        const isAdded = addModule(
            context,
            file,
            exported,
            InteractionKind.SubcommandGroup,
            () => ({
                kind: InteractionKind.SubcommandGroup,
                command,
                key,
                module: exported,
            }),
            (instance, location) => ({
                kind: InteractionKind.SubcommandGroup,
                file: location,
                command,
                key,
                instance,
            }),
        );

        if (isAdded) {
            await loadChatInputSubcommands(
                context,
                command,
                key,
                groupDirectory,
            );
        }
    }
}

async function loadChatInputSubcommands(
    context: LoadContext,
    command: string,
    groupKey: string | null,
    directory: string,
): Promise<void> {
    const subcommandsPath = join(directory, "subcommands");

    for (const fileName of await listSubcommandFiles(subcommandsPath)) {
        const file = join(subcommandsPath, fileName);
        const key = removeExtension(fileName);
        const exported = loadCommonJsModule<SlashSubcommand>(file);

        addModule(
            context,
            file,
            exported,
            InteractionKind.Subcommand,
            () => ({
                kind: InteractionKind.Subcommand,
                command,
                groupKey,
                key,
                module: exported,
            }),
            (instance, location) => ({
                kind: InteractionKind.Subcommand,
                file: location,
                command,
                groupKey,
                key,
                instance,
            }),
        );
    }
}

async function loadContextMenus(context: LoadContext): Promise<void> {
    const contextMenuPath = join(context.root, "contextmenus");

    for (const folder of ["message", "user"] as const) {
        const files = await listModuleFiles(join(contextMenuPath, folder));

        context.logger.info("Loading %s context menu commands", folder);

        let i = 0;

        for (const fileName of files) {
            context.logger.success(
                "%d. %s loaded",
                ++i,
                removeExtension(fileName),
            );

            const file = join(contextMenuPath, folder, fileName);
            const exported = loadCommonJsModule<
                MessageContextMenuCommand & UserContextMenuCommand
            >(file);

            if (folder === "message") {
                addModule(
                    context,
                    file,
                    exported,
                    InteractionKind.MessageContextMenu,
                    () => ({
                        kind: InteractionKind.MessageContextMenu,
                        module: exported,
                    }),
                    (instance, location) => ({
                        kind: InteractionKind.MessageContextMenu,
                        file: location,
                        instance,
                    }),
                );
            } else {
                addModule(
                    context,
                    file,
                    exported,
                    InteractionKind.UserContextMenu,
                    () => ({
                        kind: InteractionKind.UserContextMenu,
                        module: exported,
                    }),
                    (instance, location) => ({
                        kind: InteractionKind.UserContextMenu,
                        file: location,
                        instance,
                    }),
                );
            }
        }
    }
}

async function loadModalSubmits(context: LoadContext): Promise<void> {
    context.logger.info("Loading modal submit commands");

    const modalPath = join(context.root, "modals");

    let i = 0;

    for (const folder of await readdir(modalPath)) {
        context.logger.info("%d. Loading folder %s", ++i, folder);

        let j = 0;

        for (const fileName of await listModuleFiles(join(modalPath, folder))) {
            const name = removeExtension(fileName);

            context.logger.success("%d.%d. %s loaded", i, ++j, name);

            const file = join(modalPath, folder, fileName);
            const exported = loadCommonJsModule<ModalCommand>(file);

            addModule(
                context,
                file,
                exported,
                InteractionKind.ModalSubmit,
                () => ({
                    kind: InteractionKind.ModalSubmit,
                    name,
                    module: exported,
                }),
                (instance, location) => ({
                    kind: InteractionKind.ModalSubmit,
                    file: location,
                    name,
                    instance,
                }),
            );
        }
    }
}

async function loadAutocompletes(context: LoadContext): Promise<void> {
    context.logger.info("Loading autocomplete handlers");

    const autocompletePath = join(context.root, "autocomplete");

    let i = 0;

    for (const folder of await readdir(autocompletePath)) {
        context.logger.info("%d. Loading folder %s", ++i, folder);

        let j = 0;

        for (const command of await readdir(join(autocompletePath, folder))) {
            context.logger.success("%d.%d. %s loaded", i, ++j, command);

            const directory = join(autocompletePath, folder, command);
            const file = join(directory, command);
            const exported = loadCommonJsModule<AutocompleteHandler>(file);

            const isAdded = addModule(
                context,
                file,
                exported,
                InteractionKind.Autocomplete,
                () => ({
                    kind: InteractionKind.Autocomplete,
                    level: "command",
                    command,
                    module: exported,
                }),
                (instance, location) => ({
                    kind: InteractionKind.Autocomplete,
                    level: "command",
                    file: location,
                    command,
                    instance,
                }),
            );

            if (isAdded) {
                await loadAutocompleteGroups(context, command, directory);
                await loadAutocompleteSubcommands(
                    context,
                    command,
                    null,
                    directory,
                );
            }
        }
    }
}

async function loadAutocompleteGroups(
    context: LoadContext,
    command: string,
    directory: string,
): Promise<void> {
    const groupsPath = join(directory, "subcommandGroups");

    for (const key of await readOptionalDirectory(groupsPath)) {
        const groupDirectory = join(groupsPath, key);
        const file = join(groupDirectory, key);
        const exported = loadCommonJsModule<AutocompleteSubhandler>(file);

        const isAdded = addModule(
            context,
            file,
            exported,
            InteractionKind.Autocomplete,
            () => ({
                kind: InteractionKind.Autocomplete,
                level: "group",
                command,
                key,
                module: exported,
            }),
            (instance, location) => ({
                kind: InteractionKind.Autocomplete,
                level: "group",
                file: location,
                command,
                key,
                instance,
            }),
        );

        if (isAdded) {
            await loadAutocompleteSubcommands(
                context,
                command,
                key,
                groupDirectory,
            );
        }
    }
}

async function loadAutocompleteSubcommands(
    context: LoadContext,
    command: string,
    groupKey: string | null,
    directory: string,
): Promise<void> {
    const subcommandsPath = join(directory, "subcommands");

    for (const fileName of await listSubcommandFiles(subcommandsPath)) {
        const file = join(subcommandsPath, fileName);
        const key = removeExtension(fileName);
        const exported = loadCommonJsModule<AutocompleteSubhandler>(file);

        addModule(
            context,
            file,
            exported,
            InteractionKind.Autocomplete,
            () => ({
                kind: InteractionKind.Autocomplete,
                level: "subcommand",
                command,
                groupKey,
                key,
                module: exported,
            }),
            (instance, location) => ({
                kind: InteractionKind.Autocomplete,
                level: "subcommand",
                file: location,
                command,
                groupKey,
                key,
                instance,
            }),
        );
    }
}

async function loadButtons(context: LoadContext): Promise<void> {
    context.logger.info("Loading button commands");

    const buttonPath = join(context.root, "buttons");

    let i = 0;

    for (const folder of await readdir(buttonPath)) {
        context.logger.info("%d. Loading folder %s", ++i, folder);

        let j = 0;

        for (const fileName of await listModuleFiles(
            join(buttonPath, folder),
        )) {
            const name = removeExtension(fileName);

            context.logger.success("%d.%d. %s loaded", i, ++j, name);

            const file = join(buttonPath, folder, fileName);
            const exported = loadCommonJsModule<ButtonCommand>(file);

            addModule(
                context,
                file,
                exported,
                InteractionKind.Button,
                () => ({
                    kind: InteractionKind.Button,
                    name,
                    module: exported,
                }),
                (instance, location) => ({
                    kind: InteractionKind.Button,
                    file: location,
                    name,
                    instance,
                }),
            );
        }
    }
}

@Injectable(dependencyTokens.interactionLoader)
export class InteractionLoader implements IInteractionLoader {
    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
        @inject(dependencyTokens.dependencyContainer)
        private readonly container: DependencyContainer,
        @inject(dependencyTokens.interactionRegistry)
        private readonly registry: IInteractionRegistry,
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    // The loader takes the registry and not the routers, because the registry
    // is what finds the router of a kind, and so the loader only maps folders
    // to kinds. The legacy collections belong to the bot that the routers hold.
    // Class-based handlers are registered into the container as singletons and
    // resolved from it, so that their constructor dependencies are injected.
    async load(root: string = join(__dirname, "..", "..", "interactions")) {
        const context: LoadContext = {
            root,
            container: this.container,
            registry: this.registry,
            logger: this.logger,
        };

        await loadChatInputs(context);
        await loadContextMenus(context);
        await loadModalSubmits(context);
        await loadAutocompletes(context);
        await loadButtons(context);

        const errors = this.registry.validate();

        if (errors.length > 0) {
            throw new Error(
                `The interaction handlers are invalid:\n${errors.map((error) => `- ${error}`).join("\n")}`,
            );
        }

        this.registry.projectIntoLegacy(this.client);
    }
}
