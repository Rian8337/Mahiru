import type { Nullish } from "@structures/utils/Nullish";
import { describe, expectTypeOf, it } from "vitest";

// Checked by `pnpm type-check`. These assertions do nothing when the tests run.
describe("Nullish", () => {
    it("allows the value, null and undefined, and nothing else", () => {
        expectTypeOf<Nullish<string>>().toEqualTypeOf<
            string | null | undefined
        >();
    });

    it("is undone by NonNullable", () => {
        expectTypeOf<NonNullable<Nullish<string>>>().toEqualTypeOf<string>();
    });
});
