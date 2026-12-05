import { getContainer, useContainer } from "@dependencies/container";
import { Config } from "@core/Config";
import {
    formatEnvironmentError,
    parseEnvironment,
} from "@services/config/environmentSchema";
import { createTestContainer } from "@test/setup/createTestContainer";
import { buildTestConfig, testEnvironment } from "@test/setup/testConfig";
import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";

function omitVariables(...names: string[]): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { ...testEnvironment };

    for (const name of names) {
        delete env[name];
    }

    return env;
}

function captureEnvironmentError(
    env: NodeJS.ProcessEnv,
    isDebug: boolean,
): ZodError | undefined {
    try {
        parseEnvironment(env, isDebug);
    } catch (e) {
        return e instanceof ZodError ? e : undefined;
    }

    return undefined;
}

function getIssuePaths(env: NodeJS.ProcessEnv, isDebug: boolean) {
    const error = captureEnvironmentError(env, isDebug);

    return error?.issues.map((issue) => issue.path.join(".")) ?? [];
}

describe("parseEnvironment", () => {
    it("requires BOT_TOKEN in production but not DEBUG_BOT_TOKEN", () => {
        const withoutDebug = omitVariables(
            "DEBUG_BOT_TOKEN",
            "DEBUG_BOT_DEPLOY_ID",
            "DEBUG_BOT_UNDEPLOY_ID",
        );

        expect(() => parseEnvironment(withoutDebug, false)).not.toThrow();

        const paths = getIssuePaths(
            omitVariables("BOT_TOKEN", "BOT_DEPLOY_ID", "BOT_UNDEPLOY_ID"),
            false,
        );

        expect(paths.sort()).toEqual([
            "BOT_DEPLOY_ID",
            "BOT_TOKEN",
            "BOT_UNDEPLOY_ID",
        ]);
    });

    it("requires DEBUG_BOT_TOKEN in debug but not BOT_TOKEN", () => {
        const withoutProduction = omitVariables(
            "BOT_TOKEN",
            "BOT_DEPLOY_ID",
            "BOT_UNDEPLOY_ID",
        );

        expect(() => parseEnvironment(withoutProduction, true)).not.toThrow();

        const paths = getIssuePaths(
            omitVariables(
                "DEBUG_BOT_TOKEN",
                "DEBUG_BOT_DEPLOY_ID",
                "DEBUG_BOT_UNDEPLOY_ID",
            ),
            true,
        );

        expect(paths.sort()).toEqual([
            "DEBUG_BOT_DEPLOY_ID",
            "DEBUG_BOT_TOKEN",
            "DEBUG_BOT_UNDEPLOY_ID",
        ]);
    });

    it("requires DROID_SERVER_INTERNAL_KEY and all DPP_* variables", () => {
        const required = [
            "DROID_SERVER_INTERNAL_KEY",
            "DPP_BROKER_URL",
            "DPP_BROKER_KEY",
            "DPP_SCORE_SERVICE_URL",
            "DPP_SCORE_SERVICE_KEY",
        ];

        const paths = getIssuePaths(omitVariables(...required), false);

        expect(paths.sort()).toEqual([...required].sort());
    });

    it("lists every missing variable in one error", () => {
        const required = [
            "DROID_API_KEY",
            "OSU_API_KEY",
            "ELAINA_DB_KEY",
            "ALICE_DB_KEY",
            "OFFICIAL_DB_HOSTNAME",
            "OFFICIAL_DB_USERNAME",
            "OFFICIAL_DB_PASSWORD",
            "OFFICIAL_DB_NAME",
            "OFFICIAL_DB_PREFIX",
        ];

        const paths = getIssuePaths(omitVariables(...required), false);

        expect(paths.sort()).toEqual([...required].sort());
    });

    it("treats an empty required variable as missing", () => {
        const paths = getIssuePaths(
            { ...testEnvironment, DROID_API_KEY: "" },
            false,
        );

        expect(paths).toEqual(["DROID_API_KEY"]);
    });

    it("warns, without failing, for missing TATSU_API_KEY, YOUTUBE_API_KEY, DISCORD_OAUTH_BACKEND_INTERNAL_KEY", () => {
        const { warnings } = parseEnvironment(
            omitVariables(
                "TATSU_API_KEY",
                "YOUTUBE_API_KEY",
                "DISCORD_OAUTH_BACKEND_INTERNAL_KEY",
                "GOOGLE_API_KEY",
                "GEMINI_API_KEY",
            ),
            false,
        );

        expect(warnings).toHaveLength(4);
        expect(warnings.join("\n")).toContain("TATSU_API_KEY");
        expect(warnings.join("\n")).toContain("YOUTUBE_API_KEY");
        expect(warnings.join("\n")).toContain(
            "DISCORD_OAUTH_BACKEND_INTERNAL_KEY",
        );
    });

    it.each(["GOOGLE_API_KEY", "GEMINI_API_KEY"])(
        "does not warn about Gemini when %s is set",
        (name) => {
            const env = omitVariables("GOOGLE_API_KEY", "GEMINI_API_KEY");
            env[name] = "gemini-key";

            const { warnings } = parseEnvironment(env, false);

            expect(warnings).toEqual([]);
        },
    );

    it("gives one Gemini warning when neither key is set", () => {
        const { warnings } = parseEnvironment(
            omitVariables("GOOGLE_API_KEY", "GEMINI_API_KEY"),
            false,
        );

        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toContain("GOOGLE_API_KEY");
        expect(warnings[0]).toContain("GEMINI_API_KEY");
    });

    it.each([false, true])(
        "returns no warnings for a complete environment (debug: %s)",
        (isDebug) => {
            expect(parseEnvironment(testEnvironment, isDebug).warnings).toEqual(
                [],
            );
        },
    );

    it("formats a failure as one readable line per variable", () => {
        const error = captureEnvironmentError(
            omitVariables("OSU_API_KEY", "BOT_TOKEN"),
            false,
        );

        expect(error).toBeInstanceOf(ZodError);
        expect(formatEnvironmentError(error!)).toBe(
            "  - BOT_TOKEN: is required\n  - OSU_API_KEY: is required",
        );
    });
});

describe("ConfigService", () => {
    it("picks the production variables outside debug mode", () => {
        const service = buildTestConfig(false);

        expect(service.isDebug).toBe(false);
        expect(service.botToken).toBe("bot-token");
        expect(service.deployCommandId).toBe("200000000000000001");
        expect(service.undeployCommandId).toBe("200000000000000002");
    });

    it("picks the debug variables in debug mode", () => {
        const service = buildTestConfig(true);

        expect(service.isDebug).toBe(true);
        expect(service.botToken).toBe("debug-bot-token");
        expect(service.deployCommandId).toBe("100000000000000001");
        expect(service.undeployCommandId).toBe("100000000000000002");
    });

    it("starts with maintenance off", () => {
        const service = buildTestConfig();

        expect(service.maintenance).toBe(false);
        expect(service.maintenanceReason).toBe("Unknown");
    });

    it("re-exposes the constant lists of the legacy Config", () => {
        const service = buildTestConfig();

        expect(service.botOwners).toBe(Config.botOwners);
        expect(service.verifyPerm).toBe(Config.verifyPerm);
        expect(service.ppChannel).toBe(Config.ppChannel);
        expect(service.activityList).toBe(Config.activityList);
        expect(service.avatarList).toBe(Config.avatarList);
    });
});

describe("legacy Config", () => {
    const rootContainer = getContainer();

    afterEach(() => {
        useContainer(rootContainer);
    });

    it("legacy Config.maintenance reads and writes the container's service", async () => {
        const service = buildTestConfig();

        await using container = await createTestContainer({
            instances: { config: service },
        });

        useContainer(container);

        Config.maintenance = true;
        Config.maintenanceReason = "Updating";

        expect(service.maintenance).toBe(true);
        expect(service.maintenanceReason).toBe("Updating");

        service.maintenance = false;

        expect(Config.maintenance).toBe(false);
    });

    it("reads the current container's service on every access", async () => {
        await using debugContainer = await createTestContainer({
            instances: {
                config: buildTestConfig(true),
            },
        });

        await using productionContainer = await createTestContainer({
            instances: {
                config: buildTestConfig(false),
            },
        });

        useContainer(debugContainer);
        expect(Config.isDebug).toBe(true);
        expect(Config.botToken).toBe("debug-bot-token");

        useContainer(productionContainer);
        expect(Config.isDebug).toBe(false);
        expect(Config.botToken).toBe("bot-token");
        expect(Config.env.OFFICIAL_DB_NAME).toBe("official-db-name");
    });

    it("keeps the debug log disabled", async () => {
        await using container = await createTestContainer({
            instances: {
                config: buildTestConfig(true),
            },
        });

        useContainer(container);

        expect(Config.enableDebugLog).toBe(false);
    });
});
