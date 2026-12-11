import { BoosterAutocomplete } from "@interactions/autocomplete/Tools/booster/booster";
import {
    createFakeAutocomplete,
    createFakeGuild,
    createFakeHandlerContext,
} from "@test/fakes";
import { describe, expect, it, vi } from "vitest";

describe("BoosterAutocomplete", () => {
    const emojis = [
        { id: "e1", name: "Smile" },
        { id: "e2", name: "smiley" },
        { id: "e3", name: "SMIRK" },
        { id: "e4", name: "frown" },
    ];

    it("filters emojis case-insensitively", async () => {
        const autocomplete = new BoosterAutocomplete();
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis }),
            focused: { name: "emoji", value: "sMi" },
        });

        await autocomplete.run(createFakeHandlerContext(interaction));

        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith([
            { name: "Smile", value: "e1" },
            { name: "smiley", value: "e2" },
            { name: "SMIRK", value: "e3" },
        ]);
    });

    it("filters emojis case-insensitively and caps at 25", async () => {
        const autocomplete = new BoosterAutocomplete();
        const many = Array.from({ length: 30 }, (_, i) => ({
            id: `m${i}`,
            name: `Moon${i}`,
        }));
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis: many }),
            focused: { name: "emoji", value: "moon" },
        });

        await autocomplete.run(createFakeHandlerContext(interaction));

        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith(
            many.slice(0, 25).map(({ id, name }) => ({ name, value: id })),
        );
    });

    it("offers every emoji for an empty focused value", async () => {
        const autocomplete = new BoosterAutocomplete();
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis }),
            focused: { name: "emoji", value: "" },
        });

        await autocomplete.run(createFakeHandlerContext(interaction));

        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith(
            emojis.map(({ id, name }) => ({ name, value: id })),
        );
    });

    it("responds with no choices when nothing matches", async () => {
        const autocomplete = new BoosterAutocomplete();
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis }),
            focused: { name: "emoji", value: "zzz" },
        });

        await autocomplete.run(createFakeHandlerContext(interaction));

        expect(interaction.respond).toHaveBeenCalledExactlyOnceWith([]);
    });

    it("propagates a failure to respond, so that it is reported", async () => {
        const autocomplete = new BoosterAutocomplete();
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis }),
            focused: { name: "emoji", value: "smi" },
        });

        vi.mocked(interaction.respond).mockRejectedValue(
            new Error("respond failed"),
        );

        await expect(
            autocomplete.run(createFakeHandlerContext(interaction)),
        ).rejects.toThrow("respond failed");
    });

    it("does not respond to another option", async () => {
        const autocomplete = new BoosterAutocomplete();
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            subcommand: "icon",
            guild: createFakeGuild({ emojis }),
            focused: { name: "other", value: "smi" },
        });

        await autocomplete.run(createFakeHandlerContext(interaction));

        expect(interaction.respond).not.toHaveBeenCalled();
    });

    it("does not respond outside a cached guild", async () => {
        const autocomplete = new BoosterAutocomplete();
        const interaction = createFakeAutocomplete({
            commandName: "booster",
            guildId: null,
            focused: { name: "emoji", value: "smi" },
        });

        await autocomplete.run(createFakeHandlerContext(interaction));

        expect(interaction.respond).not.toHaveBeenCalled();
    });
});
