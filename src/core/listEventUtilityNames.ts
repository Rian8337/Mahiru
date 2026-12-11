import { readdir } from "node:fs/promises";
import { join } from "node:path";

/**
 * Lists the names of the utilities of an event, which are the compiled
 * modules in its `utils` folder.
 *
 * @param eventDirectory The directory of the event.
 * @returns The names of the utilities, without the file extension. It is empty if the event has no `utils` folder.
 * @throws If the `utils` folder cannot be read for a reason other than being missing.
 */
export async function listEventUtilityNames(
    eventDirectory: string,
): Promise<string[]> {
    let files: string[];

    try {
        files = await readdir(join(eventDirectory, "utils"));
    } catch (e) {
        // Git does not track empty folders, so an event whose utilities were
        // all removed has no `utils` folder at all.
        if (e instanceof Error && Reflect.get(e, "code") === "ENOENT") {
            return [];
        }

        throw e;
    }

    return files
        .filter((file) => file.endsWith(".js"))
        .map((file) => file.substring(0, file.length - 3));
}
