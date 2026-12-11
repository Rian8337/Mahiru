import type { Bot } from "@core/Bot";
import type {
    IInteractionLookup,
    IInteractionRegistration,
    IInteractionRegistry,
} from "@core/interactions/IInteractionRegistry";
import { InteractionKind } from "@core/interactions/InteractionKind";
import { InteractionLoader } from "@core/interactions/InteractionLoader";
import { InteractionRegistry } from "@core/interactions/InteractionRegistry";
import type { ResolvedTarget } from "@core/interactions/ResolvedTarget";
import type {
    ClassHandlerEntry,
    LegacyHandlerEntry,
} from "@core/interactions/routers/HandlerEntry";
import type {
    IApplicationCommandSource,
    IAutocompleteResolver,
    IInteractionRouter,
    ILegacyProjector,
    IPeerValidator,
    ITargetResolver,
} from "@core/interactions/routers/IInteractionRouter";
import {
    createFakeAutocomplete,
    createFakeBot,
    createFakeButton,
    createFakeChatInput,
    createFakeHandlerContext,
} from "@test/fakes";
import {
    ApplicationCommandType,
    type AutocompleteInteraction,
    type BaseInteraction,
    type RESTPostAPIApplicationCommandsJSONBody,
} from "discord.js";
import { describe, expect, expectTypeOf, it } from "vitest";

// A router that only has what every router has. The capabilities are added by
// the subclasses below, so that each test only involves the ones it needs.
class FakeRouter implements IInteractionRouter {
    readonly handlers: ClassHandlerEntry[] = [];

    readonly legacy: LegacyHandlerEntry[] = [];

    constructor(
        readonly kinds: readonly InteractionKind[],
        private readonly errors: readonly string[] = [],
    ) {}

    canRoute(_interaction: BaseInteraction) {
        return false;
    }

    *validate() {
        yield* this.errors;
    }

    addHandler(entry: ClassHandlerEntry) {
        this.handlers.push(entry);
    }

    addLegacy(entry: LegacyHandlerEntry) {
        this.legacy.push(entry);
    }
}

class FakeTargetRouter extends FakeRouter implements ITargetResolver {
    constructor(
        kind: InteractionKind,
        private readonly accepts: (interaction: BaseInteraction) => boolean,
    ) {
        super([kind]);
    }

    override canRoute(interaction: BaseInteraction) {
        return this.accepts(interaction);
    }

    resolve(): ResolvedTarget {
        return {
            kind: this.kinds[0],
            logName: "fake",
            cooldownSeconds: 0,
            replyEphemeral: false,
            instantDeferInDebug: true,
            run: async () => undefined,
        };
    }
}

class FakeAutocompleteRouter
    extends FakeRouter
    implements IAutocompleteResolver
{
    constructor() {
        super([InteractionKind.Autocomplete]);
    }

    override canRoute(interaction: BaseInteraction) {
        return interaction.isAutocomplete();
    }

    resolveAutocomplete(interaction: AutocompleteInteraction) {
        return async () => {
            await interaction.respond([]);
        };
    }
}

class FakeCommandSourceRouter
    extends FakeRouter
    implements IApplicationCommandSource
{
    constructor(
        private readonly json?: RESTPostAPIApplicationCommandsJSONBody,
    ) {
        super([InteractionKind.ChatInput]);
    }

    getApplicationCommandJSON() {
        return this.json;
    }
}

class FakeProjectorRouter extends FakeRouter implements ILegacyProjector {
    readonly projectedInto: Bot[] = [];

    constructor() {
        super([InteractionKind.ChatInput]);
    }

    projectIntoLegacy(client: Bot) {
        this.projectedInto.push(client);
    }
}

class FakePeerRouter extends FakeRouter implements IPeerValidator {
    constructor(private readonly peerErrors: readonly string[]) {
        super([InteractionKind.Button]);
    }

    *validateAgainst(peers: readonly IInteractionRouter[]) {
        yield* this.peerErrors;
        yield `${peers.length} peers`;
    }
}

const poolJSON: RESTPostAPIApplicationCommandsJSONBody = {
    name: "pool",
    type: ApplicationCommandType.ChatInput,
    description: "Pool.",
};

describe("InteractionRegistry", () => {
    it("has only members that its interfaces declare", () => {
        expectTypeOf<InteractionRegistry>().toExtend<IInteractionRegistry>();
        expectTypeOf<keyof InteractionRegistry>().toEqualTypeOf<
            keyof IInteractionRegistry
        >();
        expectTypeOf<IInteractionRegistry>().toExtend<IInteractionLookup>();
        expectTypeOf<IInteractionRegistry>().toExtend<IInteractionRegistration>();
    });

    it("is what the loader takes", () => {
        expectTypeOf<
            ConstructorParameters<typeof InteractionLoader>[2]
        >().toEqualTypeOf<IInteractionRegistry>();
    });

    it("resolves through the first router that can route the interaction", () => {
        const registry = new InteractionRegistry([
            new FakeTargetRouter(InteractionKind.Button, (i) => i.isButton()),
            new FakeTargetRouter(InteractionKind.ChatInput, (i) =>
                i.isChatInputCommand(),
            ),
        ]);

        expect(
            registry.resolve(createFakeButton({ customId: "x" }))?.kind,
        ).toBe(InteractionKind.Button);
        expect(
            registry.resolve(createFakeChatInput({ commandName: "x" }))?.kind,
        ).toBe(InteractionKind.ChatInput);
    });

    it("resolves nothing when no router can route the interaction", () => {
        const registry = new InteractionRegistry([
            new FakeTargetRouter(InteractionKind.Button, (i) => i.isButton()),
            new FakeAutocompleteRouter(),
        ]);

        expect(
            registry.resolve(createFakeChatInput({ commandName: "x" })),
        ).toBeUndefined();
    });

    it("resolves autocomplete through the router that resolves it", async () => {
        const registry = new InteractionRegistry([
            new FakeTargetRouter(InteractionKind.Button, () => true),
            new FakeAutocompleteRouter(),
        ]);
        const interaction = createFakeAutocomplete({
            commandName: "x",
            focused: { name: "a", value: "" },
        });

        const runner = registry.resolveAutocomplete(interaction);

        expect(runner).toBeDefined();

        await runner?.(createFakeHandlerContext(interaction));

        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith([]);
    });

    it("resolves no autocomplete when no router resolves it", () => {
        const registry = new InteractionRegistry([
            new FakeTargetRouter(InteractionKind.Button, () => true),
        ]);

        expect(
            registry.resolveAutocomplete(
                createFakeAutocomplete({
                    commandName: "x",
                    focused: { name: "a", value: "" },
                }),
            ),
        ).toBeUndefined();
    });

    it("takes application command JSON from the first router that has it", () => {
        const registry = new InteractionRegistry([
            new FakeAutocompleteRouter(),
            new FakeCommandSourceRouter(),
            new FakeCommandSourceRouter(poolJSON),
        ]);

        expect(
            registry.getApplicationCommandJSON(
                "pool",
                ApplicationCommandType.ChatInput,
            ),
        ).toBe(poolJSON);
    });

    it("returns no application command JSON when no router has it", () => {
        const registry = new InteractionRegistry([
            new FakeAutocompleteRouter(),
            new FakeCommandSourceRouter(),
        ]);

        expect(
            registry.getApplicationCommandJSON(
                "pool",
                ApplicationCommandType.ChatInput,
            ),
        ).toBeUndefined();
    });

    it("collects the load errors, each router's errors and the peer checks into an array", () => {
        const registry = new InteractionRegistry([
            new FakeRouter([InteractionKind.Button], ["a", "b"]),
            new FakePeerRouter(["peer error"]),
            new FakeRouter([InteractionKind.ModalSubmit], ["c"]),
        ]);

        registry.recordLoadError("loader error");

        expect(registry.validate()).toEqual([
            "loader error",
            "a",
            "b",
            "c",
            "peer error",
            "3 peers",
        ]);
    });

    it("validates to an empty array when nothing is wrong", () => {
        expect(
            new InteractionRegistry([
                new FakeRouter([InteractionKind.Button]),
            ]).validate(),
        ).toEqual([]);
    });

    it("projects through the routers that can project", () => {
        const projector = new FakeProjectorRouter();
        const registry = new InteractionRegistry([
            new FakeAutocompleteRouter(),
            projector,
        ]);
        const bot = createFakeBot();

        registry.projectIntoLegacy(bot);

        expect(projector.projectedInto).toEqual([bot]);
    });

    it("hands entries to the router that takes their kind", () => {
        const button = new FakeRouter([InteractionKind.Button]);
        const chatInput = new FakeRouter([
            InteractionKind.ChatInput,
            InteractionKind.Subcommand,
        ]);
        const registry = new InteractionRegistry([button, chatInput]);

        registry.addHandler({
            kind: InteractionKind.Subcommand,
            file: "x",
            command: "pool",
            groupKey: null,
            key: "pool-info",
            instance: {},
        });
        registry.addHandler({
            kind: InteractionKind.Button,
            file: "x",
            name: "x",
            instance: {},
        });

        expect(chatInput.handlers.map((entry) => entry.kind)).toEqual([
            InteractionKind.Subcommand,
        ]);
        expect(button.handlers.map((entry) => entry.kind)).toEqual([
            InteractionKind.Button,
        ]);
        expect(button.legacy).toEqual([]);
    });

    it("hands legacy entries to the router that takes their kind", () => {
        const button = new FakeRouter([InteractionKind.Button]);
        const registry = new InteractionRegistry([button]);

        registry.addLegacy({
            kind: InteractionKind.Button,
            name: "x",
            module: { run: async () => undefined },
        });

        expect(button.legacy).toHaveLength(1);
        expect(button.handlers).toEqual([]);
    });

    it("throws for an entry that no router takes", () => {
        const registry = new InteractionRegistry([
            new FakeRouter([InteractionKind.Button]),
        ]);

        expect(() => {
            registry.addHandler({
                kind: InteractionKind.ModalSubmit,
                file: "x",
                name: "x",
                instance: {},
            });
        }).toThrow(/ModalSubmit/);
    });
});
