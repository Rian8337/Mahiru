import { TicketPresetProcessorRegistry } from "@discord/tickets/presets/TicketPresetProcessorRegistry";
import { createFakeTicketPresetProcessor } from "@test/fakes";
import { describe, expect, it } from "vitest";

describe("TicketPresetProcessorRegistry", () => {
    const first = createFakeTicketPresetProcessor(1);
    const second = createFakeTicketPresetProcessor(2);
    const registry = new TicketPresetProcessorRegistry([first, second]);

    it("finds the processor of a preset", () => {
        expect(registry.getProcessor(2)).toBe(second);
        expect(registry.getProcessor(1)).toBe(first);
    });

    it.each([3, Number.NaN])("throws for the ID %s", (presetId) => {
        expect(() => registry.getProcessor(presetId)).toThrow(
            "Unable to determine a processor for this ticket preset.",
        );
    });
});
