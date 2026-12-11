import consola from "consola";
import { ZodError } from "zod";
import { ConfigService } from "./ConfigService";
import { formatEnvironmentError, parseEnvironment } from "./environmentSchema";

/**
 * Validates environment variables and builds the config service from them.
 *
 * A warning is logged for each missing optional variable.
 *
 * @param env The environment variables, usually `process.env`.
 * @param isDebug Whether the bot runs in debug mode.
 * @returns The config service.
 * @throws An `Error` that lists every missing required variable.
 */
export function createConfigService(
    env: NodeJS.ProcessEnv,
    isDebug: boolean,
): ConfigService {
    try {
        const parsed = parseEnvironment(env, isDebug);

        for (const warning of parsed.warnings) {
            consola.warn(warning);
        }

        return new ConfigService(parsed.env, isDebug);
    } catch (e) {
        if (!(e instanceof ZodError)) {
            throw e;
        }

        // zod's own message is a JSON dump, so list the variables instead.
        throw new Error(
            `Invalid environment variables for ${isDebug ? "debug" : "production"} mode:\n${formatEnvironmentError(e)}`,
            { cause: e },
        );
    }
}
