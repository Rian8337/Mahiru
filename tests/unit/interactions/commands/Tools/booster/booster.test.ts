import { CommandCategory } from "@enums/core/CommandCategory";
import { BoosterCommand } from "@interactions/commands/Tools/booster/booster";
import { ApplicationIntegrationType } from "discord.js";
import { describe, expect, it } from "vitest";
import { createBoosterScope } from "./createBoosterScope";

describe("BoosterCommand", () => {
    it("is a guild-install command without options or run", async () => {
        await using scope = await createBoosterScope();
        const command = scope.container.resolve(BoosterCommand);

        expect(command.data.toJSON()).toMatchObject({
            name: "booster",
            description: "Manages booster roles.",
            options: [],
            integration_types: [ApplicationIntegrationType.GuildInstall],
        });
        expect(command).not.toHaveProperty("run");
    });

    it("keeps the legacy category, examples and ephemeral replies", async () => {
        await using scope = await createBoosterScope();
        const command = scope.container.resolve(BoosterCommand);

        expect(command.meta).toEqual({
            category: CommandCategory.tools,
            examples: [],
            replyEphemeral: true,
        });
    });
});
