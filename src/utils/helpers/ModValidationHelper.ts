import { ModUtil } from "@rian8337/osu-base";
import { consola } from "consola";

/**
 * A helper for checking stored or API mods before they are deserialized.
 *
 * `ModUtil.deserializeMods` throws for invalid mods, including when it is called from within the
 * osu! libraries (such as in the constructor of `Score`). Records should be checked with this
 * helper as they are loaded, so that invalid ones are skipped instead.
 */
export abstract class ModValidationHelper {
    /**
     * The properties that are used to identify a record in logs.
     */
    private static readonly identifierKeys = [
        "id",
        "scoreId",
        "uid",
        "hash",
    ] as const;

    /**
     * Checks whether serialized mods can be deserialized. Invalid mods are logged.
     *
     * @param mods The serialized mods, or their JSON string representation.
     * @param source Where the mods were loaded from, for logging.
     * @param record The record that the mods belong to, for identifying it in logs.
     * @returns Whether the mods are valid.
     */
    static hasValidMods(
        mods: unknown,
        source: string,
        record: object = {},
    ): boolean {
        const issues = this.getIssues(mods);

        if (issues.length === 0) {
            return true;
        }

        const values = record as Record<string, unknown>;

        const identifiers = this.identifierKeys
            .filter((key) => values[key] !== undefined)
            .map((key) => `${key}: ${String(values[key])}`)
            .join(", ");

        consola.warn(
            `Invalid mods in ${source}${identifiers ? ` (${identifiers})` : ""}: ${issues.join("; ")}`,
        );

        return false;
    }

    /**
     * Removes rows with invalid mods. Invalid rows are logged.
     *
     * Rows without a `mods` property are kept, as database queries may not select the column.
     *
     * @param rows The rows.
     * @param source Where the rows were loaded from, for logging.
     * @returns The rows that are safe to use, in their original order.
     */
    static keepValidRows<T extends object>(
        rows: readonly T[],
        source: string,
    ): T[] {
        return rows.filter((row) => {
            const { mods } = row as { readonly mods?: unknown };

            return mods === undefined || this.hasValidMods(mods, source, row);
        });
    }

    /**
     * Gets the reasons why serialized mods cannot be deserialized.
     *
     * @param mods The serialized mods, or their JSON string representation.
     * @returns The reasons, empty if the mods are valid.
     */
    private static getIssues(mods: unknown): string[] {
        let value = mods;

        if (typeof mods === "string") {
            try {
                value = JSON.parse(mods);
            } catch (e) {
                return [(e as Error).message];
            }
        }

        return Array.from(
            ModUtil.validateMods(value),
            (issue) => issue.message,
        );
    }
}
