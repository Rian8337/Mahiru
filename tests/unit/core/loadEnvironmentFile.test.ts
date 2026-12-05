import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadEnvironmentFile } from "@core/loadEnvironmentFile";

describe("loadEnvironmentFile", () => {
    let directory: string | undefined;

    afterEach(() => {
        delete process.env.MAHIRU_TEST_VAR;

        if (directory) {
            rmSync(directory, { recursive: true, force: true });
            directory = undefined;
        }
    });

    it("returns false and does not throw when the file is missing", () => {
        expect(loadEnvironmentFile("does-not-exist.env")).toBe(false);
    });

    it("loads variables from an existing file", () => {
        directory = mkdtempSync(join(tmpdir(), "mahiru-env-"));
        const tmpPath = join(directory, "test.env");

        writeFileSync(tmpPath, "MAHIRU_TEST_VAR=1\n");

        expect(loadEnvironmentFile(tmpPath)).toBe(true);
        expect(process.env.MAHIRU_TEST_VAR).toBe("1");
    });
});
