import { BoosterClaimSubcommand } from "@interactions/commands/Tools/booster/subcommands/booster-claim";
import { BoosterClaimAvailability } from "@services/booster/IBoosterRoleService";
import {
    createFakeChatInput,
    createFakeGuild,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, it, vi } from "vitest";
import { createBoosterTestContainer } from "./createBoosterTestContainer";

describe("BoosterClaimSubcommand", () => {
    const user = createFakeUser({ id: "u1", username: "Alice" });

    // A guild with a server booster role, and a member who is boosting it.
    function createClaimInteraction({
        isBoosting = true,
        hasServerBoosterRole = true,
    } = {}) {
        const serverBoosterRole = createFakeRole({
            id: "server-booster",
            position: 7,
        });
        const createdRole = createFakeRole({ id: "claimed" });
        const guild = createFakeGuild({
            premiumSubscriberRole: hasServerBoosterRole
                ? serverBoosterRole
                : null,
            createdRole,
        });
        const member = createFakeMember({
            user,
            premiumSince: isBoosting ? new Date(0) : null,
        });

        return {
            guild,
            member,
            createdRole,
            interaction: createFakeChatInput({
                commandName: "booster",
                subcommand: "claim",
                user,
                guild,
                member,
            }),
        };
    }

    it("has the legacy builder and a cooldown of 10 seconds", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);

        expect(subcommand.data.toJSON()).toEqual({
            name: "claim",
            description:
                "Claim your booster role. As of now, only 20 boosters can claim their booster role.",
            type: 1,
            options: [],
        });
        expect(subcommand.meta).toEqual({ cooldown: 10 });
    });

    it("creates the role above the server booster role, records it, adds it, and replies with success", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder, service } = harness;
        const { guild, member, createdRole, interaction } =
            createClaimInteraction();

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(service.checkAvailability).toHaveBeenCalledExactlyOnceWith("u1");
        expect(guild.roles.create).toHaveBeenCalledExactlyOnceWith({
            name: "Alice's Booster Role",
            position: 8,
            reason: "Booster role claimed by Alice (u1)",
        });
        expect(service.recordClaim).toHaveBeenCalledExactlyOnceWith(
            "u1",
            "claimed",
        );
        expect(member.roles.add).toHaveBeenCalledExactlyOnceWith(
            createdRole,
            "Booster role claimed",
        );
        expect(guild.roles.create).toHaveBeenCalledBefore(service.recordClaim);
        expect(service.recordClaim).toHaveBeenCalledBefore(
            vi.mocked(member.roles.add),
        );
        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(responder.deferReply).toHaveBeenCalledBefore(
            service.checkAvailability,
        );
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatAccept(
                "You have successfully claimed your booster role! Use other subcommands to manage its name, color, and icon.",
            ),
        });
    });

    it("rejects without a server booster role, without deferring or asking the service", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder, service } = harness;
        const { guild, interaction } = createClaimInteraction({
            hasServerBoosterRole: false,
        });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.deferReply).not.toHaveBeenCalled();
        expect(service.checkAvailability).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you cannot claim a booster role in this server as it does not have one set up!",
            ),
        });
        expect(guild.roles.create).not.toHaveBeenCalled();
    });

    it("rejects a member who is not boosting, without deferring or asking the service", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder, service } = harness;
        const { guild, interaction } = createClaimInteraction({
            isBoosting: false,
        });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.deferReply).not.toHaveBeenCalled();
        expect(service.checkAvailability).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you cannot claim a booster role as you are not currently boosting the server!",
            ),
        });
        expect(guild.roles.create).not.toHaveBeenCalled();
    });

    it("checks the server booster role before the boosting state", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder } = harness;
        const { interaction } = createClaimInteraction({
            hasServerBoosterRole: false,
            isBoosting: false,
        });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you cannot claim a booster role in this server as it does not have one set up!",
            ),
        });
    });

    it("defers before the database checks, and rejects a user who already claimed", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder, service } = harness;
        const { guild, interaction } = createClaimInteraction();

        service.checkAvailability.mockResolvedValue(
            BoosterClaimAvailability.AlreadyClaimed,
        );

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(service.checkAvailability).toHaveBeenCalledExactlyOnceWith("u1");
        expect(responder.deferReply).toHaveBeenCalledBefore(
            service.checkAvailability,
        );
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you have already claimed your booster role!",
            ),
        });
        expect(guild.roles.create).not.toHaveBeenCalled();
        expect(service.recordClaim).not.toHaveBeenCalled();
    });

    it("rejects when the maximum number of roles have been claimed", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder, service } = harness;
        const { guild, interaction } = createClaimInteraction();

        service.checkAvailability.mockResolvedValue(
            BoosterClaimAvailability.LimitReached,
        );

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, the maximum number of booster roles have already been claimed!",
            ),
        });
        expect(guild.roles.create).not.toHaveBeenCalled();
        expect(service.recordClaim).not.toHaveBeenCalled();
    });

    it("does nothing outside a cached guild", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterClaimSubcommand);
        const { responder, service } = harness;

        await subcommand.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "booster",
                    subcommand: "claim",
                    guildId: null,
                }),
            ),
        );

        expect(service.checkAvailability).not.toHaveBeenCalled();
        expect(responder.reply).not.toHaveBeenCalled();
        expect(responder.deferReply).not.toHaveBeenCalled();
    });
});
