import { BoosterIconSubcommand } from "@interactions/commands/Tools/booster/subcommands/booster-icon";
import {
    createFakeChatInput,
    createFakeGuild,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { GuildFeature } from "discord.js";
import { describe, expect, it } from "vitest";
import { createBoosterTestContainer } from "./createBoosterTestContainer";

describe("BoosterIconSubcommand", () => {
    const user = createFakeUser({ id: "u1", username: "Alice" });

    function createIconInteraction(
        guildOptions: Parameters<typeof createFakeGuild>[0] = {},
    ) {
        return createFakeChatInput({
            commandName: "booster",
            subcommand: "icon",
            user,
            guild: createFakeGuild({
                features: [GuildFeature.RoleIcons],
                ...guildOptions,
            }),
            member: createFakeMember({ user }),
            options: { emoji: "e1" },
        });
    }

    it("has the legacy builder", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);

        expect(subcommand.data.toJSON()).toEqual({
            name: "icon",
            description: "Change your booster role's icon to a server emoji.",
            type: 1,
            options: [
                {
                    name: "emoji",
                    description:
                        "The name of the server emoji to set as the icon.",
                    type: 3,
                    required: false,
                    autocomplete: true,
                },
            ],
        });
        expect(subcommand.meta).toEqual({});
    });

    it("rejects without RoleIcons feature", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);
        const { responder, service } = harness;
        const interaction = createFakeChatInput({
            commandName: "booster",
            subcommand: "icon",
            user,
            guild: createFakeGuild(),
            member: createFakeMember({ user }),
            options: { emoji: "e1" },
        });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.deferReply).not.toHaveBeenCalled();
        expect(service.getOwnedRoleId).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, this server does not have the Role Icons feature enabled!",
            ),
        });
    });

    it("sets the emoji as the icon of the role and replies with success", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);
        const { responder, service } = harness;
        const role = createFakeRole({ id: "r1" });
        const interaction = createIconInteraction({
            roles: [role],
            emojis: [{ id: "e1", name: "smile" }],
        });

        service.getOwnedRoleId.mockResolvedValue("r1");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(role.setIcon).toHaveBeenCalledExactlyOnceWith(
            { id: "e1", name: "smile" },
            "Booster role icon changed by Alice (u1)",
        );
        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatAccept(
                "Successfully changed the icon of your booster role!",
            ),
        });
    });

    it("rejects a user without a booster role", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);
        const { responder } = harness;
        const interaction = createIconInteraction();

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you do not have a booster role!",
            ),
        });
    });

    it("replies not found when the role was deleted", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);
        const { responder, service } = harness;
        const interaction = createIconInteraction();

        service.getOwnedRoleId.mockResolvedValue("deleted");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, I could not find your booster role!",
            ),
        });
    });

    it("rejects an emoji that cannot be fetched", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);
        const { responder, service } = harness;
        const role = createFakeRole({ id: "r1" });
        const interaction = createIconInteraction({ roles: [role] });

        service.getOwnedRoleId.mockResolvedValue("r1");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(role.setIcon).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, I could not find the emoji you provided!",
            ),
        });
    });

    it("does nothing outside a cached guild", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterIconSubcommand);
        const { responder } = harness;

        await subcommand.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "booster",
                    subcommand: "icon",
                    guildId: null,
                    options: { emoji: "e1" },
                }),
            ),
        );

        expect(responder.reply).not.toHaveBeenCalled();
        expect(responder.deferReply).not.toHaveBeenCalled();
    });
});
