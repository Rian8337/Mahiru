import { CommandCategory } from "@enums/core/CommandCategory";
import { TicketCommand } from "@interactions/commands/General/ticket/ticket";
import { InteractionContextType } from "discord.js";
import { describe, expect, it } from "vitest";
import { createTicketTestContainer } from "./createTicketTestContainer";

describe("TicketCommand", () => {
    it("is a guild-only command with only subcommands", async () => {
        await using harness = await createTicketTestContainer();
        const command = harness.container.resolve(TicketCommand);

        expect(command.meta).toEqual({
            category: CommandCategory.general,
            examples: [],
            replyEphemeral: true,
        });
        expect(command.data.toJSON().contexts).toEqual([
            InteractionContextType.Guild,
        ]);
        expect("run" in command).toBe(false);
    });
});
