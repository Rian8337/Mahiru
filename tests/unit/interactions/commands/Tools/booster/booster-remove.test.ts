import { BoosterRemoveSubcommand } from "@interactions/commands/Tools/booster/subcommands/booster-remove";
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

describe("BoosterRemoveSubcommand", () => {
    const user = createFakeUser({ id: "u1", username: "Alice" });

    function createRemoveInteraction(
        roles: Parameters<typeof createFakeGuild>[0] = {},
    ) {
        return createFakeChatInput({
            commandName: "booster",
            subcommand: "remove",
            user,
            guild: createFakeGuild(roles),
            member: createFakeMember({ user }),
        });
    }

    it("has the legacy builder", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterRemoveSubcommand);

        expect(subcommand.data.toJSON()).toEqual({
            name: "remove",
            description: "Remove your booster role.",
            type: 1,
            options: [],
        });
        expect(subcommand.meta).toEqual({});
    });

    it("deletes the role and the record", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterRemoveSubcommand);
        const { responder, service } = scope;
        const role = createFakeRole({ id: "r1" });
        const interaction = createRemoveInteraction({ roles: [role] });

        service.getOwnedRoleId.mockResolvedValue("r1");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(role.delete).toHaveBeenCalledExactlyOnceWith(
            "Booster role removed by Alice (u1)",
        );
        expect(service.removeRecord).toHaveBeenCalledExactlyOnceWith("u1");
        expect(role.delete).toHaveBeenCalledBefore(service.removeRecord);
        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: MessageCreator.createAccept(
                "Successfully removed your booster role.",
            ),
        });
    });

    it("rejects a user without a booster role", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterRemoveSubcommand);
        const { responder, service } = scope;
        const interaction = createRemoveInteraction();

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: MessageCreator.createReject(
                "I'm sorry, you do not have a booster role!",
            ),
        });
        expect(service.removeRecord).not.toHaveBeenCalled();
    });

    it("replies not found and keeps the record when the role was deleted", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterRemoveSubcommand);
        const { responder, service } = scope;
        const interaction = createRemoveInteraction();

        service.getOwnedRoleId.mockResolvedValue("deleted");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: MessageCreator.createReject(
                "I'm sorry, I could not find your booster role!",
            ),
        });
        expect(service.removeRecord).not.toHaveBeenCalled();
    });

    it("does nothing outside a cached guild", async () => {
        await using scope = await createBoosterScope();
        const subcommand = scope.container.resolve(BoosterRemoveSubcommand);
        const { responder, service } = scope;

        await subcommand.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "booster",
                    subcommand: "remove",
                    guildId: null,
                }),
            ),
        );

        expect(service.getOwnedRoleId).not.toHaveBeenCalled();
        expect(responder.deferReply).not.toHaveBeenCalled();
    });
});
