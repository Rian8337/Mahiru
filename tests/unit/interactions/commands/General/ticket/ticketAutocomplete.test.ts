import { TicketAutocomplete } from "@interactions/autocomplete/General/ticket/ticket";
import { createFakeAutocomplete, createFakeHandlerContext } from "@test/fakes";
import { describe, expect, it } from "vitest";
import { createTicketTestContainer } from "./createTicketTestContainer";

describe("TicketAutocomplete", () => {
    it("responds with the matching preset names", async () => {
        await using harness = await createTicketTestContainer();
        const handler = harness.container.resolve(TicketAutocomplete);
        const interaction = createFakeAutocomplete({
            commandName: "ticket",
            subcommand: "create",
            focused: { name: "preset", value: "reb" },
        });

        await handler.run(createFakeHandlerContext(interaction));

        expect(
            harness.presetRepository.searchNames,
        ).toHaveBeenCalledExactlyOnceWith("reb");
        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith([
            { name: "Account Rebind", value: "Account Rebind" },
        ]);
    });
});
