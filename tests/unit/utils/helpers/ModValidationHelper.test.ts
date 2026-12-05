import consola from "consola";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    MockInstance,
    vi,
} from "vitest";
import { ModValidationHelper } from "@utils/helpers/ModValidationHelper";

let warn: MockInstance;

beforeEach(() => {
    warn = vi.spyOn(consola, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ModValidationHelper.hasValidMods", () => {
    it.each([
        { mods: [] },
        { mods: [{ acronym: "HD" }] },
        { mods: '[{"acronym":"HD"}]' },
    ])("accepts $mods", ({ mods }) => {
        expect(ModValidationHelper.hasValidMods(mods, "test")).toBe(true);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([
        { mods: [{ acronym: "ZZ" }] },
        { mods: [{ acronym: "HD" }, { acronym: "HD" }] },
        { mods: "not json" },
        { mods: "{}" },
        { mods: "null" },
        { mods: null },
        { mods: undefined },
    ])("rejects and logs $mods", ({ mods }) => {
        expect(ModValidationHelper.hasValidMods(mods, "test")).toBe(false);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("logs the source, the identifiers and the reason", () => {
        ModValidationHelper.hasValidMods([{ acronym: "ZZ" }], "recent play", {
            scoreId: 7001,
            uid: 3002,
            hash: "abcdef",
        });

        const message = String(warn.mock.calls[0][0]);

        for (const part of [
            "recent play",
            "7001",
            "3002",
            "abcdef",
            "unknown acronym",
        ]) {
            expect(message).toContain(part);
        }
    });
});

describe("ModValidationHelper.keepValidRows", () => {
    it("keeps valid rows and rows without a mods column, in order", () => {
        const rows = [
            { id: 1, mods: "[]" },
            { id: 2, mods: '[{"acronym":"ZZ"}]' },
            { id: 3 },
            { id: 4, mods: [{ acronym: "HD" }] },
        ];

        expect(
            ModValidationHelper.keepValidRows(rows, "test").map((r) => r.id),
        ).toEqual([1, 3, 4]);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("returns an empty list when every row is invalid", () => {
        expect(
            ModValidationHelper.keepValidRows([{ mods: "x" }], "test"),
        ).toEqual([]);
    });
});
