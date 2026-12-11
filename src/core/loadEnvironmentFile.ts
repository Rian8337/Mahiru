import { existsSync } from "node:fs";

/**
 * Loads environment variables from a file into `process.env`.
 *
 * @param path The path to the environment file. Defaults to `.env`.
 * @returns `true` if the file was loaded, `false` if it does not exist.
 */
export function loadEnvironmentFile(path = ".env"): boolean {
    if (!existsSync(path)) {
        return false;
    }

    process.loadEnvFile(path);
    return true;
}
