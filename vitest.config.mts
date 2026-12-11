import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = (name: string, directory: string) => ({
    find: new RegExp(`^@${name}/`),
    replacement: fileURLToPath(new URL(`./src/${directory}/`, import.meta.url)),
});

export default defineConfig({
    resolve: {
        // Mirrors `compilerOptions.paths` in `tsconfig.json`.
        alias: [
            alias("core", "core"),
            alias("database", "database"),
            alias("dependencies", "dependencies"),
            alias("discord", "discord"),
            alias("enums", "enums"),
            alias("events", "events"),
            alias("interactions", "interactions"),
            alias("locales", "locales"),
            alias("localization", "localization"),
            alias("repositories", "repositories"),
            alias("services", "services"),
            alias("structures", "structures"),
            alias("utils", "utils"),
            {
                find: /^@test\//,
                replacement: fileURLToPath(
                    new URL("./tests/", import.meta.url),
                ),
            },
        ],
    },
    test: {
        include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
        setupFiles: ["./tests/setup/setup.ts"],
        mockReset: true,
        passWithNoTests: false,
        maxWorkers: "25%",
    },
});
