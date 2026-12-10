import { dependencyTokens } from "@dependencies/tokens";
import { CommandCategory } from "@enums/core/CommandCategory";
import { PingCommand } from "@interactions/commands/General/ping/ping";
import type { IPingService } from "@services/ping/IPingService";
import {
    createFakeApiMember,
    createFakeChatInput,
    createFakeHandlerContext,
    createFakeMember,
    createFakeResponder,
} from "@test/fakes";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { Locale } from "discord.js";
import { describe, expect, it, vi } from "vitest";

describe("PingCommand", () => {
    // The scope makes the test container the current one, because the legacy
    // `MessageCreator` and `EmbedCreator` read the config through it. Tests
    // resolve the command from `scope.container` after binding the scope with
    // `await using`, so that a failed resolve still restores the container.
    async function createScope() {
        const responder = createFakeResponder();

        const pingService: IPingService = {
            measureLatencies: vi.fn(async () => ({
                discordWs: 45,
                droidServer: 120,
                elainaDb: 30,
                aliceDb: 31,
            })),
        };

        const scope = await createHandlerScope({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
                child.registerInstance(
                    dependencyTokens.pingService,
                    pingService,
                );
            },
        });

        return Object.assign(scope, { responder, pingService });
    }

    // The JSON of the only embed that the command replied with.
    function getRepliedEmbed(
        responder: ReturnType<typeof createFakeResponder>,
    ) {
        expect(responder.reply).toHaveBeenCalledTimes(1);

        const [, reply] = responder.reply.mock.calls[0];
        const [embed] = reply.embeds ?? [];

        if (!embed || !("toJSON" in embed)) {
            throw new Error("The reply has no embed builder.");
        }

        return embed.toJSON();
    }

    it("builder JSON matches the legacy config", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);

        expect(command.data.toJSON()).toMatchObject({
            name: "ping",
            description: "Pong!",
            options: [],
        });
    });

    it("keeps the legacy category and example", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);

        expect(command.meta).toEqual({
            category: CommandCategory.general,
            examples: [
                {
                    command: "ping",
                    description: "will give my websocket ping to Discord.",
                },
            ],
        });
    });

    it("defers then replies with four embed fields in the user's language", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);
        const { responder, pingService } = scope;
        const interaction = createFakeChatInput({ commandName: "ping" });

        await command.run(createFakeHandlerContext(interaction, "id"));

        expect(pingService.measureLatencies).toHaveBeenCalledTimes(1);
        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(responder.deferReply).toHaveBeenCalledBefore(responder.reply);
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: MessageCreator.createAccept("Pong!"),
            embeds: [
                expect.objectContaining({
                    data: expect.objectContaining({
                        fields: [
                            { name: "Soket Web Discord", value: "45ms" },
                            { name: "Server osu!droid", value: "120ms" },
                            { name: "Basis Data Elaina", value: "30ms" },
                            { name: "Basis Data Alice", value: "31ms" },
                        ],
                    }),
                }),
            ],
        });
    });

    it("responds in the language of the context, not in the locale of the interaction", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);

        // The locale of the interaction is Indonesian, which the language of
        // the context overrides.
        await command.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "ping",
                    locale: Locale.Indonesian,
                }),
                "en",
            ),
        );

        expect(getRepliedEmbed(scope.responder).fields).toEqual([
            { name: "Discord Websocket", value: "45ms" },
            { name: "osu!droid Server", value: "120ms" },
            { name: "Elaina Database", value: "30ms" },
            { name: "Alice Database", value: "31ms" },
        ]);
    });

    it("colors the embed with the display color of the member", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);

        await command.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "ping",
                    member: createFakeMember({ displayColor: 0xff0000 }),
                }),
            ),
        );

        expect(getRepliedEmbed(scope.responder).color).toBe(0xff0000);
    });

    it("leaves the embed uncolored in a direct message", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);

        await command.run(
            createFakeHandlerContext(
                createFakeChatInput({ commandName: "ping", guildId: null }),
            ),
        );

        expect(getRepliedEmbed(scope.responder).color).toBeUndefined();
    });

    it("leaves the embed uncolored in an uncached guild, and names the author", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);
        const interaction = createFakeChatInput({
            commandName: "ping",
            guild: null,
            member: createFakeApiMember(),
        });

        await command.run(createFakeHandlerContext(interaction));

        const embed = getRepliedEmbed(scope.responder);

        expect(embed.color).toBeUndefined();
        expect(embed.author).toEqual({
            name: interaction.user.tag,
            icon_url: interaction.user.avatarURL(),
        });
    });

    it("does not reply when measuring fails", async () => {
        await using scope = await createScope();
        const command = scope.container.resolve(PingCommand);
        const { responder, pingService } = scope;

        vi.mocked(pingService.measureLatencies).mockRejectedValue(
            new Error("measuring failed"),
        );

        await expect(
            command.run(
                createFakeHandlerContext(
                    createFakeChatInput({ commandName: "ping" }),
                ),
            ),
        ).rejects.toThrow("measuring failed");

        expect(responder.deferReply).toHaveBeenCalledTimes(1);
        expect(responder.reply).not.toHaveBeenCalled();
    });
});
