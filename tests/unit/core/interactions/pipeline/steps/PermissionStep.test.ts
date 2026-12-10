import { PipelineStepResult } from "@core/interactions/pipeline/IPipelineStep";
import { InteractionKind } from "@core/interactions/InteractionKind";
import type { Permission } from "@core/interactions/Permission";
import { PermissionStep } from "@core/interactions/pipeline/steps/PermissionStep";
import { createFakeChatInput } from "@test/fakes";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { buildTestConfig } from "@test/setup/testConfig";
import type { PermissionsString } from "discord.js";
import { describe, expect, it } from "vitest";
import {
    createFakeTarget,
    createInteractionPipelineContext,
    expectGateRejection,
} from "../createInteractionPipelineContext";

const noPermission =
    "I'm sorry, you do not have the permission to execute this command.";

function buildRequirement(permissions: string): string {
    return `${noPermission} You need these permissions: ${permissions}`;
}

function createGuildInteraction(memberPermissions: PermissionsString[]) {
    return createFakeChatInput({ commandName: "ping", memberPermissions });
}

function createDmInteraction() {
    return createFakeChatInput({ commandName: "ping", guildId: null });
}

async function run(
    interaction: ReturnType<typeof createFakeChatInput>,
    topLevelPermissions: Permission[] | undefined,
    isOwner = false,
) {
    return new PermissionStep().execute(
        createInteractionPipelineContext({
            interaction,
            isOwner,
            target: createFakeTarget({ topLevelPermissions }),
        }),
    );
}

describe("PermissionStep", () => {
    it("runs for chat input commands only", () => {
        expect(new PermissionStep().kinds).toEqual(
            new Set([InteractionKind.ChatInput]),
        );
    });

    it("passes a command that needs no permissions", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction([]);

        await expect(run(interaction, undefined)).resolves.toBe(
            PipelineStepResult.Continue,
        );
        await expect(run(interaction, [])).resolves.toBe(
            PipelineStepResult.Continue,
        );

        expect(interaction.reply).not.toHaveBeenCalled();
    });

    it("rejects a guild member lacking a permission", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction([]);

        await expect(run(interaction, ["ManageGuild"])).resolves.toBe(
            PipelineStepResult.Stop,
        );

        expectGateRejection(interaction, buildRequirement("Manage Guild"));
    });

    it("admits a guild member holding the permission", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction(["ManageGuild"]);

        await expect(run(interaction, ["ManageGuild"])).resolves.toBe(
            PipelineStepResult.Continue,
        );

        expect(interaction.reply).not.toHaveBeenCalled();
    });

    it("requires every permission, and lists all of them", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction(["ManageGuild"]);

        await expect(
            run(interaction, ["ManageGuild", "BanMembers"]),
        ).resolves.toBe(PipelineStepResult.Stop);

        expectGateRejection(
            interaction,
            buildRequirement("Manage Guild, Ban Members"),
        );
    });

    it("rejects a non-owner in DMs for any permission", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createDmInteraction();

        await expect(run(interaction, ["SendMessages"])).resolves.toBe(
            PipelineStepResult.Stop,
        );

        expectGateRejection(interaction, buildRequirement("Send Messages"));
    });

    // Owners are only exempt through the `BotOwner` permission, not for ordinary ones.
    it("rejects an owner in DMs for an ordinary permission", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createDmInteraction();

        await expect(run(interaction, ["SendMessages"], true)).resolves.toBe(
            PipelineStepResult.Stop,
        );

        expectGateRejection(interaction, buildRequirement("Send Messages"));
    });

    it("BotOwner permission admits only owners", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const ownerInteraction = createDmInteraction();
        const memberInteraction = createGuildInteraction(["Administrator"]);

        await expect(run(ownerInteraction, ["BotOwner"], true)).resolves.toBe(
            PipelineStepResult.Continue,
        );
        await expect(run(memberInteraction, ["BotOwner"], false)).resolves.toBe(
            PipelineStepResult.Stop,
        );

        expect(ownerInteraction.reply).not.toHaveBeenCalled();
        expectGateRejection(memberInteraction, buildRequirement("Bot Owner"));
    });

    it("Special admits everyone", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createDmInteraction();

        await expect(run(interaction, ["Special"])).resolves.toBe(
            PipelineStepResult.Continue,
        );

        expect(interaction.reply).not.toHaveBeenCalled();
    });

    // The permissions are scanned in order for `BotOwner` and `Special`, and the
    // first of them decides, so the ordinary permissions beside it are ignored.
    it("lets a BotOwner entry decide even when the member holds the ordinary permissions", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction(["ManageGuild"]);

        await expect(
            run(interaction, ["ManageGuild", "BotOwner"], false),
        ).resolves.toBe(PipelineStepResult.Stop);

        expectGateRejection(
            interaction,
            buildRequirement("Manage Guild, Bot Owner"),
        );
    });

    it("lets a Special entry admit a member lacking the ordinary permissions", async () => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction([]);

        await expect(
            run(interaction, ["ManageGuild", "Special"]),
        ).resolves.toBe(PipelineStepResult.Continue);
    });

    it.each([
        [
            "kr",
            "죄송해요, 이 명령어를 실행할 권한이 없어요. 이 권한들이 필요해요: Manage Guild",
        ],
        [
            "es",
            "Lo siento, no tienes permisos para usar este comando. Tu necesitas estos permisos: Manage Guild",
        ],
        [
            "id",
            "Maaf, kamu tidak memiliki izin untuk mengeksekusi perintah ini. You need these permissions: Manage Guild",
        ],
    ] as const)("rejects in %s", async (language, text) => {
        await using _scope = await createHandlerScope({
            instances: { config: buildTestConfig() },
        });
        const interaction = createGuildInteraction([]);

        await new PermissionStep().execute(
            createInteractionPipelineContext({
                interaction,
                language,
                target: createFakeTarget({
                    topLevelPermissions: ["ManageGuild"],
                }),
            }),
        );

        expectGateRejection(interaction, text);
    });
});
