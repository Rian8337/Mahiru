import { listEventUtilityNames } from "@core/listEventUtilityNames";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("listEventUtilityNames", () => {
    let eventDirectory: string;

    beforeEach(async () => {
        eventDirectory = await mkdtemp(join(tmpdir(), "mahiru-event-"));
    });

    afterEach(async () => {
        await rm(eventDirectory, { recursive: true, force: true });
    });

    it("lists the compiled utilities by name", async () => {
        const utilities = join(eventDirectory, "utils");

        await mkdir(utilities);
        await writeFile(join(utilities, "welcomeMessage.js"), "");
        await writeFile(join(utilities, "welcomeMessage.js.map"), "");
        await writeFile(join(utilities, "welcomeMessage.d.ts"), "");
        await writeFile(join(utilities, "notifyBan.js"), "");

        expect((await listEventUtilityNames(eventDirectory)).sort()).toEqual([
            "notifyBan",
            "welcomeMessage",
        ]);
    });

    it("finds no utilities in an empty folder", async () => {
        await mkdir(join(eventDirectory, "utils"));

        await expect(listEventUtilityNames(eventDirectory)).resolves.toEqual(
            [],
        );
    });

    it("finds no utilities when the event has no utils folder", async () => {
        await expect(listEventUtilityNames(eventDirectory)).resolves.toEqual(
            [],
        );
    });

    it("rethrows an error other than a missing folder", async () => {
        // A file where the folder should be makes the read fail with ENOTDIR.
        await writeFile(join(eventDirectory, "utils"), "");

        await expect(
            listEventUtilityNames(eventDirectory),
        ).rejects.toMatchObject({ code: "ENOTDIR" });
    });
});
