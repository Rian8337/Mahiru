import { z, type ZodError } from "zod";

const requiredVariable = z
    .string({ error: "is required" })
    .min(1, { error: "must not be empty" });

const optionalVariable = z.string().optional();

// Variables that every run needs, in both debug and production.
const alwaysRequiredShape = {
    DROID_API_KEY: requiredVariable,
    OSU_API_KEY: requiredVariable,
    ELAINA_DB_KEY: requiredVariable,
    ALICE_DB_KEY: requiredVariable,
    OFFICIAL_DB_HOSTNAME: requiredVariable,
    OFFICIAL_DB_USERNAME: requiredVariable,
    OFFICIAL_DB_PASSWORD: requiredVariable,
    OFFICIAL_DB_NAME: requiredVariable,
    OFFICIAL_DB_PREFIX: requiredVariable,
    DROID_SERVER_INTERNAL_KEY: requiredVariable,
    DPP_BROKER_URL: requiredVariable,
    DPP_BROKER_KEY: requiredVariable,
    DPP_SCORE_SERVICE_URL: requiredVariable,
    DPP_SCORE_SERVICE_KEY: requiredVariable,
};

const productionShape = {
    BOT_TOKEN: requiredVariable,
    BOT_DEPLOY_ID: requiredVariable,
    BOT_UNDEPLOY_ID: requiredVariable,
};

const debugShape = {
    DEBUG_BOT_TOKEN: requiredVariable,
    DEBUG_BOT_DEPLOY_ID: requiredVariable,
    DEBUG_BOT_UNDEPLOY_ID: requiredVariable,
};

// Variables whose features fail when used if they are missing, so they only
// produce a warning at startup.
const optionalShape = {
    TATSU_API_KEY: optionalVariable,
    YOUTUBE_API_KEY: optionalVariable,
    DISCORD_OAUTH_BACKEND_INTERNAL_KEY: optionalVariable,

    // The Gemini SDK reads these two itself, so they are only checked for a warning.
    GOOGLE_API_KEY: optionalVariable,
    GEMINI_API_KEY: optionalVariable,

    // Read by the official database pool. The driver default applies when unset.
    OFFICIAL_DB_PORT: optionalVariable,
};

// Whichever mode is inactive, its variables stay optional in the result type.
const environmentShape = {
    ...alwaysRequiredShape,
    ...optionalShape,
    BOT_TOKEN: optionalVariable,
    BOT_DEPLOY_ID: optionalVariable,
    BOT_UNDEPLOY_ID: optionalVariable,
    DEBUG_BOT_TOKEN: optionalVariable,
    DEBUG_BOT_DEPLOY_ID: optionalVariable,
    DEBUG_BOT_UNDEPLOY_ID: optionalVariable,
};

/**
 * The validated environment variables of the bot.
 *
 * Variables that are required in only one mode are typed as optional here.
 * `IConfigService` exposes the ones of the active mode as non-optional.
 */
export type Environment = z.infer<z.ZodObject<typeof environmentShape>>;

/**
 * The result of validating the environment.
 */
export interface ParsedEnvironment {
    /**
     * The validated environment variables.
     */
    env: Environment;

    /**
     * Messages about optional variables that are missing.
     */
    warnings: string[];
}

function hasValue(value: string | undefined): boolean {
    return value !== undefined && value !== "";
}

function collectWarnings(env: Environment): string[] {
    const warnings: string[] = [];

    const optionalFeatureVariables = [
        ["TATSU_API_KEY", "Tatsu requests"],
        ["YOUTUBE_API_KEY", "YouTube requests"],
        [
            "DISCORD_OAUTH_BACKEND_INTERNAL_KEY",
            "Discord role connection updates",
        ],
    ] as const;

    for (const [name, feature] of optionalFeatureVariables) {
        if (!hasValue(env[name])) {
            warnings.push(`${name} is not set, so ${feature} will fail`);
        }
    }

    if (!hasValue(env.GOOGLE_API_KEY) && !hasValue(env.GEMINI_API_KEY)) {
        warnings.push(
            "Neither GOOGLE_API_KEY nor GEMINI_API_KEY is set, so Gemini requests will fail",
        );
    }

    return warnings;
}

/**
 * Validates environment variables.
 *
 * Variables that are required in only one mode are checked according to `isDebug`.
 * Unknown variables are dropped from the result.
 *
 * @param env The environment variables, usually `process.env`.
 * @param isDebug Whether the bot runs in debug mode.
 * @returns The validated variables, and a warning for each missing optional variable.
 * @throws A `ZodError` that lists every missing or empty required variable.
 */
export function parseEnvironment(
    env: NodeJS.ProcessEnv,
    isDebug: boolean,
): ParsedEnvironment {
    const schema = z.object({
        ...environmentShape,
        ...(isDebug ? debugShape : productionShape),
    });

    const parsed = schema.parse(env);

    return { env: parsed, warnings: collectWarnings(parsed) };
}

/**
 * Formats the failure of `parseEnvironment` as one line per variable.
 *
 * @param error The error thrown by `parseEnvironment`.
 * @returns The lines, sorted by variable name.
 */
export function formatEnvironmentError(error: ZodError): string {
    return error.issues
        .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
        .sort()
        .join("\n");
}
