import { ConfigService } from "@services/config/ConfigService";
import {
    parseEnvironment,
    type Environment,
} from "@services/config/environmentSchema";

/**
 * A complete set of fake environment variables, shaped like `process.env`.
 *
 * It must define every key of `Environment`, optional ones included, so parsing it
 * produces no warnings in either mode. Copy it into a `NodeJS.ProcessEnv` to remove keys.
 */
export const testEnvironment = {
    DEBUG_BOT_TOKEN: "debug-bot-token",
    DEBUG_BOT_DEPLOY_ID: "100000000000000001",
    DEBUG_BOT_UNDEPLOY_ID: "100000000000000002",
    BOT_TOKEN: "bot-token",
    BOT_DEPLOY_ID: "200000000000000001",
    BOT_UNDEPLOY_ID: "200000000000000002",
    OSU_API_KEY: "osu-api-key",
    DROID_API_KEY: "droid-api-key",
    TATSU_API_KEY: "tatsu-api-key",
    YOUTUBE_API_KEY: "youtube-api-key",
    GOOGLE_API_KEY: "google-api-key",
    GEMINI_API_KEY: "gemini-api-key",
    ELAINA_DB_KEY: "elaina-db-key",
    ALICE_DB_KEY: "alice-db-key",
    DROID_SERVER_INTERNAL_KEY: "droid-server-internal-key",
    DPP_BROKER_URL: "http://broker.test",
    DPP_BROKER_KEY: "broker-key",
    DPP_SCORE_SERVICE_URL: "http://scores.test",
    DPP_SCORE_SERVICE_KEY: "score-key",
    DISCORD_OAUTH_BACKEND_INTERNAL_KEY: "discord-oauth-key",
    OFFICIAL_DB_HOSTNAME: "official-db.test",
    OFFICIAL_DB_USERNAME: "official-db-user",
    OFFICIAL_DB_PASSWORD: "official-db-password",
    OFFICIAL_DB_NAME: "official-db-name",
    OFFICIAL_DB_PREFIX: "test_",
    OFFICIAL_DB_PORT: "3306",
} satisfies Required<Environment>;

/**
 * Builds a config service from `testEnvironment`.
 *
 * @param isDebug Whether the service runs in debug mode. Defaults to production.
 */
export function buildTestConfig(isDebug = false): ConfigService {
    return new ConfigService(
        parseEnvironment(testEnvironment, isDebug).env,
        isDebug,
    );
}

/**
 * The config service that test containers register by default.
 *
 * It is shared, so tests that change its maintenance state must restore it
 * or build their own with `buildTestConfig`.
 */
export const testConfig = buildTestConfig();
