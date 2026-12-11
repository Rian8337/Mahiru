import { RoleColorType } from "@enums/interactions/RoleColorType";
import { BoosterColorSubcommand } from "@interactions/commands/Tools/booster/subcommands/booster-color";
import { BoosterColorRejection } from "@services/booster/IBoosterRoleService";
import {
    createFakeChatInput,
    createFakeGuild,
    createFakeHandlerContext,
    createFakeMember,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { GuildFeature, type RoleColorsResolvable } from "discord.js";
import { describe, expect, it } from "vitest";
import { createBoosterTestContainer } from "./createBoosterTestContainer";

describe("BoosterColorSubcommand", () => {
    const user = createFakeUser({ id: "u1", username: "Alice" });

    function createColorInteraction(
        options: Parameters<typeof createFakeChatInput>[0]["options"],
        guildOptions: Parameters<typeof createFakeGuild>[0] = {},
    ) {
        return createFakeChatInput({
            commandName: "booster",
            subcommand: "color",
            user,
            guild: createFakeGuild(guildOptions),
            member: createFakeMember({ user }),
            options,
        });
    }

    it("has the legacy builder", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);

        expect(subcommand.data.toJSON()).toEqual({
            name: "color",
            description: "Change your booster role's color.",
            type: 1,
            options: [
                {
                    name: "type",
                    description: "The type of color to set.",
                    type: 3,
                    required: true,
                    choices: [
                        { name: "Solid", value: "solid" },
                        { name: "Gradient", value: "gradient" },
                        { name: "Holographic", value: "holographic" },
                    ],
                },
                {
                    name: "primarycolor",
                    description:
                        "The primary color to set. Required for solid and gradient types.",
                    type: 3,
                    required: false,
                },
                {
                    name: "secondarycolor",
                    description:
                        "The secondary color to set. Required for gradient type.",
                    type: 3,
                    required: false,
                },
            ],
        });
        expect(subcommand.meta).toEqual({});
    });

    it("validates the options against the features of the guild and sets the colors", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { responder, service } = harness;
        const role = createFakeRole({ id: "r1" });
        const interaction = createColorInteraction(
            {
                type: RoleColorType.Gradient,
                primarycolor: "#111111",
                secondarycolor: "#222222",
            },
            { roles: [role], features: [GuildFeature.EnhancedRoleColors] },
        );
        const colors: RoleColorsResolvable = {
            primaryColor: "#111111",
            secondaryColor: "#222222",
        };

        service.getOwnedRoleId.mockResolvedValue("r1");
        service.validateColor.mockReturnValue({ ok: true, colors });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(service.validateColor).toHaveBeenCalledExactlyOnceWith(
            RoleColorType.Gradient,
            "#111111",
            "#222222",
            true,
        );
        expect(role.setColors).toHaveBeenCalledExactlyOnceWith(
            colors,
            "Booster role color changed by Alice (u1)",
        );
        expect(responder.deferReply).toHaveBeenCalledExactlyOnceWith(
            interaction,
        );
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatAccept(
                "Successfully changed the color of your booster role.",
            ),
        });
    });

    it("tells the service that the guild has no enhanced colors, and passes absent colors as null", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { service } = harness;
        const role = createFakeRole({ id: "r1" });

        service.getOwnedRoleId.mockResolvedValue("r1");

        await subcommand.run(
            createFakeHandlerContext(
                createColorInteraction(
                    { type: RoleColorType.Holographic },
                    { roles: [role] },
                ),
            ),
        );

        expect(service.validateColor).toHaveBeenCalledExactlyOnceWith(
            RoleColorType.Holographic,
            null,
            null,
            false,
        );
    });

    it("stops after the Enhanced Role Colors rejection", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { responder, service } = harness;
        const role = createFakeRole({ id: "r1" });
        const interaction = createColorInteraction(
            { type: RoleColorType.Holographic },
            { roles: [role] },
        );

        service.getOwnedRoleId.mockResolvedValue("r1");
        service.validateColor.mockReturnValue({
            ok: false,
            reason: BoosterColorRejection.EnhancedColorsDisabled,
        });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(role.setColors).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, the server does not have Enhanced Role Colors enabled!",
            ),
        });
    });

    it.each([
        [
            BoosterColorRejection.MissingSolidColor,
            "I'm sorry, you must provide a color for solid color type!",
        ],
        [
            BoosterColorRejection.InvalidSolidColor,
            "I'm sorry, the provided primary color is not a valid hex code!",
        ],
        [
            BoosterColorRejection.EnhancedColorsDisabled,
            "I'm sorry, the server does not have Enhanced Role Colors enabled!",
        ],
        [
            BoosterColorRejection.MissingGradientColors,
            "I'm sorry, you must provide both primary and secondary colors for gradient color type!",
        ],
        [
            BoosterColorRejection.InvalidGradientPrimaryColor,
            "I'm sorry, the primary color is not a valid hex code!",
        ],
        [
            BoosterColorRejection.InvalidGradientSecondaryColor,
            "I'm sorry, the secondary color is not a valid hex code!",
        ],
    ])("rejects with the message of %s", async (reason, message) => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { responder, service } = harness;
        const role = createFakeRole({ id: "r1" });
        const interaction = createColorInteraction(
            { type: RoleColorType.Solid },
            { roles: [role] },
        );

        service.getOwnedRoleId.mockResolvedValue("r1");
        service.validateColor.mockReturnValue({ ok: false, reason });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(role.setColors).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(message),
        });
    });

    it("rejects a user without a booster role", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { responder, service } = harness;
        const interaction = createColorInteraction({
            type: RoleColorType.Solid,
        });

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(service.validateColor).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, you do not have a booster role!",
            ),
        });
    });

    it("replies not found when the role was deleted", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { responder, service } = harness;
        const interaction = createColorInteraction({
            type: RoleColorType.Solid,
        });

        service.getOwnedRoleId.mockResolvedValue("deleted");

        await subcommand.run(createFakeHandlerContext(interaction));

        expect(service.validateColor).not.toHaveBeenCalled();
        expect(responder.reply).toHaveBeenCalledExactlyOnceWith(interaction, {
            content: harness.formatter.formatReject(
                "I'm sorry, I could not find your booster role!",
            ),
        });
    });

    it("throws for a color type that the builder does not offer", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const role = createFakeRole({ id: "r1" });

        harness.service.getOwnedRoleId.mockResolvedValue("r1");

        await expect(
            subcommand.run(
                createFakeHandlerContext(
                    createColorInteraction(
                        { type: "rainbow" },
                        { roles: [role] },
                    ),
                ),
            ),
        ).rejects.toThrow('Unknown role color type "rainbow"');
        expect(role.setColors).not.toHaveBeenCalled();
    });

    it("does nothing outside a cached guild", async () => {
        await using harness = await createBoosterTestContainer();
        const subcommand = harness.container.resolve(BoosterColorSubcommand);
        const { responder, service } = harness;

        await subcommand.run(
            createFakeHandlerContext(
                createFakeChatInput({
                    commandName: "booster",
                    subcommand: "color",
                    guildId: null,
                    options: { type: RoleColorType.Solid },
                }),
            ),
        );

        expect(service.getOwnedRoleId).not.toHaveBeenCalled();
        expect(responder.deferReply).not.toHaveBeenCalled();
    });
});
