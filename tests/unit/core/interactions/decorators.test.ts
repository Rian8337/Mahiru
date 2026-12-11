import {
    ButtonInteractionHandler,
    AutocompleteInteractionHandler,
    getInteractionKind,
    interactionKindMetadataKey,
    MessageContextMenuInteractionHandler,
    ModalSubmitInteractionHandler,
    ChatInputInteractionHandler,
    SubcommandGroupInteractionHandler,
    SubcommandInteractionHandler,
    UserContextMenuInteractionHandler,
} from "@core/interactions/decorators";
import type {
    IAutocompleteInteractionHandler,
    IButtonInteractionHandler,
    IMessageContextMenuInteractionHandler,
    IModalSubmitInteractionHandler,
    IChatInputInteractionHandler,
    ISubcommandGroupInteractionHandler,
    ISubcommandInteractionHandler,
    IUserContextMenuInteractionHandler,
} from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import { InteractionKind } from "@core/interactions/InteractionKind";
import type { CommandExample } from "@core/interactions/meta";
import type { SlashCommand } from "@structures/core/SlashCommand";
import { CommandCategory } from "@enums/core/CommandCategory";
import { injectableClassesKey } from "@dependencies/decorator";
import { createTestContainer } from "@test/setup/createTestContainer";
import {
    ApplicationCommandType,
    ContextMenuCommandBuilder,
    SlashCommandBuilder,
    SlashCommandSubcommandBuilder,
    SlashCommandSubcommandGroupBuilder,
    type AutocompleteInteraction,
    type ButtonInteraction,
    type ChatInputCommandInteraction,
    type MessageContextMenuCommandInteraction,
    type ModalSubmitInteraction,
    type UserContextMenuCommandInteraction,
} from "discord.js";
import { describe, expect, expectTypeOf, it } from "vitest";

// Sample handlers, one per kind. Compiling them proves each interface is
// implementable with real builders and the matching decorator.

@ChatInputInteractionHandler()
class SampleChatInputCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("sample")
        .setDescription("A sample command.")
        .addStringOption((option) =>
            option.setName("text").setDescription("Some text."),
        );

    readonly meta = {
        category: CommandCategory.general,
        examples: [
            {
                command: "sample",
                arguments: [{ name: "text", value: "hello" }],
                description: "Runs the sample command.",
            },
        ],
        permissions: ["BotOwner"],
        cooldown: 5,
    } satisfies IChatInputInteractionHandler["meta"];

    async run(
        _context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<void> {}

    async beforeSubcommand(
        _context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<boolean> {
        return true;
    }
}

@ChatInputInteractionHandler()
class SampleSubcommandsOnlyChatInputCommand implements IChatInputInteractionHandler {
    readonly data = new SlashCommandBuilder()
        .setName("sample")
        .setDescription("A command with subcommands.")
        .addSubcommand((subcommand) =>
            subcommand.setName("child").setDescription("A subcommand."),
        );

    readonly meta = {
        category: CommandCategory.tools,
        examples: [],
    } satisfies IChatInputInteractionHandler["meta"];
}

@SubcommandGroupInteractionHandler()
class SampleSubcommandGroup implements ISubcommandGroupInteractionHandler {
    readonly data = new SlashCommandSubcommandGroupBuilder()
        .setName("group")
        .setDescription("A group.");

    readonly meta = { replyEphemeral: true };

    async beforeSubcommand(
        _context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<boolean> {
        return true;
    }
}

@SubcommandInteractionHandler()
class SampleSubcommand implements ISubcommandInteractionHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("child")
        .setDescription("A subcommand.");

    readonly meta = {
        permissions: ["Special"],
    } satisfies ISubcommandInteractionHandler["meta"];

    async run(
        _context: InteractionHandlerContext<ChatInputCommandInteraction>,
    ): Promise<void> {}
}

@UserContextMenuInteractionHandler()
class SampleUserContextMenu implements IUserContextMenuInteractionHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("Sample user")
        .setType(ApplicationCommandType.User);

    readonly meta = { cooldown: 3 };

    async run(
        _context: InteractionHandlerContext<UserContextMenuCommandInteraction>,
    ): Promise<void> {}
}

@MessageContextMenuInteractionHandler()
class SampleMessageContextMenu implements IMessageContextMenuInteractionHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("Sample message")
        .setType(ApplicationCommandType.Message);

    readonly meta = { instantDeferInDebug: false };

    async run(
        _context: InteractionHandlerContext<MessageContextMenuCommandInteraction>,
    ): Promise<void> {}
}

@ButtonInteractionHandler()
class SampleButton implements IButtonInteractionHandler {
    readonly meta = { cooldown: 1, replyEphemeral: true };

    async run(
        _context: InteractionHandlerContext<ButtonInteraction>,
    ): Promise<void> {}
}

@ModalSubmitInteractionHandler()
class SampleModalSubmit implements IModalSubmitInteractionHandler {
    readonly meta = { replyEphemeral: true };

    async run(
        _context: InteractionHandlerContext<ModalSubmitInteraction>,
    ): Promise<void> {}
}

@AutocompleteInteractionHandler()
class SampleAutocomplete implements IAutocompleteInteractionHandler {
    async run(
        _context: InteractionHandlerContext<AutocompleteInteraction>,
    ): Promise<void> {}
}

describe("interaction handler decorators", () => {
    it.each([
        [
            "ChatInputInteractionHandler",
            SampleChatInputCommand,
            InteractionKind.ChatInput,
        ],
        [
            "SubcommandGroupInteractionHandler",
            SampleSubcommandGroup,
            InteractionKind.SubcommandGroup,
        ],
        [
            "SubcommandInteractionHandler",
            SampleSubcommand,
            InteractionKind.Subcommand,
        ],
        [
            "UserContextMenuInteractionHandler",
            SampleUserContextMenu,
            InteractionKind.UserContextMenu,
        ],
        [
            "MessageContextMenuInteractionHandler",
            SampleMessageContextMenu,
            InteractionKind.MessageContextMenu,
        ],
        ["ButtonInteractionHandler", SampleButton, InteractionKind.Button],
        [
            "ModalSubmitInteractionHandler",
            SampleModalSubmit,
            InteractionKind.ModalSubmit,
        ],
        [
            "AutocompleteInteractionHandler",
            SampleAutocomplete,
            InteractionKind.Autocomplete,
        ],
    ])("records the kind on classes decorated with %s", (_, cls, kind) => {
        expect(getInteractionKind(cls)).toBe(kind);
        expect(Reflect.getOwnMetadata(interactionKindMetadataKey, cls)).toBe(
            kind,
        );
    });

    it("returns undefined for legacy module exports and plain functions", () => {
        const legacyRun = async () => {};
        const legacyConfig = {
            name: "ping",
            description: "Pings.",
            options: [],
            example: [],
        };

        class UndecoratedClass {}

        expect(getInteractionKind(legacyRun)).toBeUndefined();
        expect(getInteractionKind(legacyConfig)).toBeUndefined();
        expect(getInteractionKind(function plain() {})).toBeUndefined();
        expect(getInteractionKind(UndecoratedClass)).toBeUndefined();
        expect(getInteractionKind("ChatInput")).toBeUndefined();
        expect(getInteractionKind(null)).toBeUndefined();
        expect(getInteractionKind(undefined)).toBeUndefined();
        expect(getInteractionKind(42)).toBeUndefined();
    });

    it("returns undefined for a handler instance rather than its class", () => {
        expect(getInteractionKind(new SampleButton())).toBeUndefined();
    });

    it("does not treat a subclass of a decorated class as a handler", () => {
        class ExtendedButton extends SampleButton {}

        expect(getInteractionKind(ExtendedButton)).toBeUndefined();
        expect(getInteractionKind(SampleButton)).toBe(InteractionKind.Button);
    });

    it("lets a decorated subclass record its own kind", () => {
        @ModalSubmitInteractionHandler()
        class ReusedAsModalSubmit extends SampleButton {}

        expect(getInteractionKind(ReusedAsModalSubmit)).toBe(
            InteractionKind.ModalSubmit,
        );
        expect(getInteractionKind(SampleButton)).toBe(InteractionKind.Button);
    });

    it("keeps decorated handlers out of registerDependencies", async () => {
        const classes: unknown[] =
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];

        expect(classes).not.toContain(SampleButton);
        expect(classes).not.toContain(SampleChatInputCommand);

        // `registerDependencies` throws for a listed class that has no
        // registration token, so building the container also proves the
        // handlers are not listed.
        await using container = await createTestContainer();

        expect(container.isRegistered(SampleButton)).toBe(false);
        expect(container.isRegistered(SampleChatInputCommand)).toBe(false);
    });

    it("lets the container construct a decorated handler once registered", async () => {
        await using container = await createTestContainer();

        container.registerSingleton(SampleButton);

        expect(container.resolve(SampleButton)).toBeInstanceOf(SampleButton);
    });
});

describe("handler interface types", () => {
    it("accepts real chat input command builders without a cast", () => {
        expectTypeOf(
            new SlashCommandBuilder().setName("a").setDescription("b"),
        ).toExtend<IChatInputInteractionHandler["data"]>();

        expectTypeOf(
            new SlashCommandBuilder()
                .setName("a")
                .setDescription("b")
                .addStringOption((option) =>
                    option.setName("c").setDescription("d"),
                ),
        ).toExtend<IChatInputInteractionHandler["data"]>();

        expectTypeOf(
            new SlashCommandBuilder()
                .setName("a")
                .setDescription("b")
                .addSubcommand((subcommand) =>
                    subcommand.setName("c").setDescription("d"),
                ),
        ).toExtend<IChatInputInteractionHandler["data"]>();

        expectTypeOf(new SampleChatInputCommand().data).toExtend<
            IChatInputInteractionHandler["data"]
        >();
        expectTypeOf(new SampleSubcommandsOnlyChatInputCommand().data).toExtend<
            IChatInputInteractionHandler["data"]
        >();
    });

    it("types the run parameter of each context menu interface as a context with the narrowed interaction", () => {
        expectTypeOf<
            Parameters<IUserContextMenuInteractionHandler["run"]>[0]
        >().toEqualTypeOf<
            InteractionHandlerContext<UserContextMenuCommandInteraction>
        >();

        expectTypeOf<
            Parameters<IMessageContextMenuInteractionHandler["run"]>[0]
        >().toEqualTypeOf<
            InteractionHandlerContext<MessageContextMenuCommandInteraction>
        >();
    });

    it("types the subcommand group hook parameter", () => {
        expectTypeOf<
            Parameters<
                NonNullable<
                    ISubcommandGroupInteractionHandler["beforeSubcommand"]
                >
            >[0]
        >().toEqualTypeOf<
            InteractionHandlerContext<ChatInputCommandInteraction>
        >();
    });

    it("types the chat input command hook parameter", () => {
        expectTypeOf<
            Parameters<
                NonNullable<IChatInputInteractionHandler["beforeSubcommand"]>
            >[0]
        >().toEqualTypeOf<
            InteractionHandlerContext<ChatInputCommandInteraction>
        >();
    });

    it("keeps CommandExample identical to the legacy example element", () => {
        expectTypeOf<CommandExample>().toEqualTypeOf<
            SlashCommand["config"]["example"][number]
        >();
    });
});
