import { BoosterNameSubcommand } from "@interactions/commands/Tools/booster/subcommands/booster-name";
import {
    createFakeChatInput,
    createFakeGuild,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { describe, expect, it } from "vitest";
import { createBoosterScope } from "./createBoosterScope";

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
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterNameSubcommand);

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
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterNameSubcommand);
        const { responder, service } = scope;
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
            content: MessageCreator.createAccept(
                "Successfully changed the name of your booster role to `Shiny`.",
            ),
        });
    });

    it("rejects a user without a booster role", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterNameSubcommand);
        const { responder } = scope;
        const interaction = createNameInteraction();

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: MessageCreator.createReject(
                "I'm sorry, you do not have a booster role!",
            ),
        });
    });

    it("replies not found when the role was deleted", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterNameSubcommand);
        const { responder, service } = scope;
        const interaction = createNameInteraction();

        service.getOwnedRoleId.mockResolvedValue("deleted");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: MessageCreator.createReject(
                "I'm sorry, I could not find your booster role!",
            ),
        });
    });

    it("does nothing outside a cached guild", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterNameSubcommand);
        const { responder, service } = scope;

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
