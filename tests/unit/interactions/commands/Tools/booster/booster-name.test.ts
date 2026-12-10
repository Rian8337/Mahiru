import { BoosterNameSubcommand } from "@interactions/commands/Tools/booster/subcommands/booster-name";
import {
    createFakeChatInput,
    createFakeGuild,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createBoosterTestContainer } from "./createBoosterTestContainer";

describe("BoosterNameSubcommand", () => {
    const user = createFakeUser({ id: "u1", username: "Alice" });

    function createNameInteraction(
        roles: Parameters<typeof createFakeGuild>[0] = {},
    ) {
        return createFakeChatInput({
            commandName: "booster",
            subcommand: "name",
            user,
            guild: createFakeGuild(roles),
            member: createFakeMember({ user }),
            options: { name: "Shiny" },
        });
    }

    it("has the legacy builder", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterNameSubcommand);

        expect(subcommand.data.toJSON()).toEqual({
            name: "name",
            description: "Change your booster role's name.",
            type: 1,
            options: [
                {
                    name: "name",
                    description: "The new name for your booster role.",
                    type: 3,
                    required: true,
                    max_length: 100,
                },
            ],
        });
        expect(subcommand.meta).toEqual({});
    });

    it("renames the role of the user and replies with success", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterNameSubcommand);
        const { responder, service } = harness;
        const role = createFakeRole({ id: "r1" });
        const interaction = createNameInteraction({ roles: [role] });

        service.getOwnedRoleId.mockResolvedValue("r1");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(service.getOwnedRoleId).toHaveBeenCalledExactlyOnceWith("u1");
        expect(role.setName).toHaveBeenCalledExactlyOnceWith(
            "Shiny",
            "Booster role name changed by Alice (u1)",
        );
        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatAccept(
                "Successfully changed the name of your booster role to `Shiny`.",
            ),
        });
    });

    it("rejects a user without a booster role", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterNameSubcommand);
        const { responder } = harness;
        const interaction = createNameInteraction();

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you do not have a booster role!",
            ),
        });
    });

    it("replies not found when the role was deleted", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterNameSubcommand);
        const { responder, service } = harness;
        const interaction = createNameInteraction();

        service.getOwnedRoleId.mockResolvedValue("deleted");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, I could not find your booster role!",
            ),
        });
    });

    it("does nothing outside a cached guild", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterNameSubcommand);
        const { responder, service } = harness;

        await subcommand.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "booster",
                    subcommand: "name",
                    guildId: null,
                    options: { name: "Shiny" },
                }),
            ),
        );

        expect(service.getOwnedRoleId).not.toHaveBeenCalled();
        expect(responder.deferReply).not.toHaveBeenCalled();
    });
});
