import "reflect-metadata";
import "./environment";
import { Bot } from "@core/Bot";
import { Config } from "@core/Config";
import { getContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { createOfficialPool } from "@database/official/OfficialDatabasePool";
import { createConfigService } from "@services/config/configServiceFactory";
import { url } from "inspector";
import {
    DroidAPIRequestBuilder,
    OsuAPIRequestBuilder,
} from "@rian8337/osu-base";
process.env.UV_THREADPOOL_SIZE = "128";

// Interim wiring until the bootstrap calls `registerDependencies`.
const configService = createConfigService(process.env, !!url());

getContainer().registerInstance(dependencyTokens.config, configService);
getContainer().registerInstance(
    dependencyTokens.officialDb,
    createOfficialPool(configService.env),
);

DroidAPIRequestBuilder.setAPIKey(Config.env.DROID_API_KEY);
OsuAPIRequestBuilder.setAPIKey(Config.env.OSU_API_KEY);

const bot = new Bot();

bot.start().catch((e) => {
    console.error(e);
    process.exit(1);
});
