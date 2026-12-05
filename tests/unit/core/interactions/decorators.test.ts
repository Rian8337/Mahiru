import {
    ButtonHandler,
    AutocompleteHandler,
    getInteractionKind,
    interactionKindMetadataKey,
    MessageContextMenuHandler,
    ModalHandler,
    SlashCommandHandler,
    SubcommandGroupHandler,
    SubcommandHandler,
    UserContextMenuHandler,
} from "@core/interactions/decorators";
import type {
    IAutocompleteHandler,
    IButtonHandler,
    IMessageContextMenuHandler,
    IModalHandler,
    ISlashCommandHandler,
    ISubcommandGroupHandler,
    ISubcommandHandler,
    IUserContextMenuHandler,
} from "@core/interactions/handlers";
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

@SlashCommandHandler()
class SampleSlashCommand implements ISlashCommandHandler {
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
    } satisfies ISlashCommandHandler["meta"];

    async run(_interaction: ChatInputCommandInteraction): Promise<void> {}

    async beforeSubcommand(
        _interaction: ChatInputCommandInteraction,
    ): Promise<boolean> {
        return true;
    }
}

@SlashCommandHandler()
class SampleSubcommandsOnlyCommand implements ISlashCommandHandler {
    readonly data = new SlashCommandBuilder()
        .setName("sample")
        .setDescription("A command with subcommands.")
        .addSubcommand((subcommand) =>
            subcommand.setName("child").setDescription("A subcommand."),
        );

    readonly meta = {
        category: CommandCategory.tools,
        examples: [],
    } satisfies ISlashCommandHandler["meta"];
}

@SubcommandGroupHandler()
class SampleSubcommandGroup implements ISubcommandGroupHandler {
    readonly data = new SlashCommandSubcommandGroupBuilder()
        .setName("group")
        .setDescription("A group.");

    readonly meta = { replyEphemeral: true };

    async beforeSubcommand(
        _interaction: ChatInputCommandInteraction,
    ): Promise<boolean> {
        return true;
    }
}

@SubcommandHandler()
class SampleSubcommand implements ISubcommandHandler {
    readonly data = new SlashCommandSubcommandBuilder()
        .setName("child")
        .setDescription("A subcommand.");

    readonly meta = {
        permissions: ["Special"],
    } satisfies ISubcommandHandler["meta"];

    async run(_interaction: ChatInputCommandInteraction): Promise<void> {}
}

@UserContextMenuHandler()
class SampleUserContextMenu implements IUserContextMenuHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("Sample user")
        .setType(ApplicationCommandType.User);

    readonly meta = { cooldown: 3 };

    async run(_interaction: UserContextMenuCommandInteraction): Promise<void> {}
}

@MessageContextMenuHandler()
class SampleMessageContextMenu implements IMessageContextMenuHandler {
    readonly data = new ContextMenuCommandBuilder()
        .setName("Sample message")
        .setType(ApplicationCommandType.Message);

    readonly meta = { instantDeferInDebug: false };

    async run(
        _interaction: MessageContextMenuCommandInteraction,
    ): Promise<void> {}
}

@ButtonHandler()
class SampleButton implements IButtonHandler {
    readonly meta = { cooldown: 1, replyEphemeral: true };

    async run(_interaction: ButtonInteraction): Promise<void> {}
}

@ModalHandler()
class SampleModal implements IModalHandler {
    readonly meta = { replyEphemeral: true };

    async run(_interaction: ModalSubmitInteraction): Promise<void> {}
}

@AutocompleteHandler()
class SampleAutocomplete implements IAutocompleteHandler {
    async run(_interaction: AutocompleteInteraction): Promise<void> {}
}

describe("interaction handler decorators", () => {
    it.each([
        [
            "SlashCommandHandler",
            SampleSlashCommand,
            InteractionKind.SlashCommand,
        ],
        [
            "SubcommandGroupHandler",
            SampleSubcommandGroup,
            InteractionKind.SubcommandGroup,
        ],
        ["SubcommandHandler", SampleSubcommand, InteractionKind.Subcommand],
        [
            "UserContextMenuHandler",
            SampleUserContextMenu,
            InteractionKind.UserContextMenu,
        ],
        [
            "MessageContextMenuHandler",
            SampleMessageContextMenu,
            InteractionKind.MessageContextMenu,
        ],
        ["ButtonHandler", SampleButton, InteractionKind.Button],
        ["ModalHandler", SampleModal, InteractionKind.Modal],
        [
            "AutocompleteHandler",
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
        expect(getInteractionKind("SlashCommand")).toBeUndefined();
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
        @ModalHandler()
        class ReusedAsModal extends SampleButton {}

        expect(getInteractionKind(ReusedAsModal)).toBe(InteractionKind.Modal);
        expect(getInteractionKind(SampleButton)).toBe(InteractionKind.Button);
    });

    it("keeps decorated handlers out of registerDependencies", async () => {
        const classes: unknown[] =
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];

        expect(classes).not.toContain(SampleButton);
        expect(classes).not.toContain(SampleSlashCommand);

        // `registerDependencies` throws for a listed class that has no
        // registration token, so building the container also proves the
        // handlers are not listed.
        await using container = await createTestContainer();

        expect(container.isRegistered(SampleButton)).toBe(false);
        expect(container.isRegistered(SampleSlashCommand)).toBe(false);
    });

    it("lets the container construct a decorated handler once registered", async () => {
        await using container = await createTestContainer();

        container.registerSingleton(SampleButton);

        expect(container.resolve(SampleButton)).toBeInstanceOf(SampleButton);
    });
});

describe("handler interface types", () => {
    it("accepts real slash command builders without a cast", () => {
        expectTypeOf(
            new SlashCommandBuilder().setName("a").setDescription("b"),
        ).toExtend<ISlashCommandHandler["data"]>();

        expectTypeOf(
            new SlashCommandBuilder()
                .setName("a")
                .setDescription("b")
                .addStringOption((option) =>
                    option.setName("c").setDescription("d"),
                ),
        ).toExtend<ISlashCommandHandler["data"]>();

        expectTypeOf(
            new SlashCommandBuilder()
                .setName("a")
                .setDescription("b")
                .addSubcommand((subcommand) =>
                    subcommand.setName("c").setDescription("d"),
                ),
        ).toExtend<ISlashCommandHandler["data"]>();

        expectTypeOf(new SampleSlashCommand().data).toExtend<
            ISlashCommandHandler["data"]
        >();
        expectTypeOf(new SampleSubcommandsOnlyCommand().data).toExtend<
            ISlashCommandHandler["data"]
        >();
    });

    it("types the run parameter of each context menu interface precisely", () => {
        expectTypeOf<
            Parameters<IUserContextMenuHandler["run"]>[0]
        >().toEqualTypeOf<UserContextMenuCommandInteraction>();

        expectTypeOf<
            Parameters<IMessageContextMenuHandler["run"]>[0]
        >().toEqualTypeOf<MessageContextMenuCommandInteraction>();
    });

    it("types the subcommand group hook parameter", () => {
        expectTypeOf<
            Parameters<
                NonNullable<ISubcommandGroupHandler["beforeSubcommand"]>
            >[0]
        >().toEqualTypeOf<ChatInputCommandInteraction>();
    });

    it("keeps CommandExample identical to the legacy example element", () => {
        expectTypeOf<CommandExample>().toEqualTypeOf<
            SlashCommand["config"]["example"][number]
        >();
    });
});
