import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import { CacheManager } from "@utils/managers/CacheManager";
import type { Snowflake } from "discord.js";
import type { ILocalePreferences } from "./ILocalePreferences";

/**
 * An `ILocalePreferences` backed by the language maps in `CacheManager`.
 */
@Injectable(dependencyTokens.localePreferences)
export class CacheLocalePreferences implements ILocalePreferences {
    getChannelLanguage(id: Snowflake): Language | undefined {
        return CacheManager.channelLocale.get(id);
    }

    getGuildLanguage(id: Snowflake): Language | undefined {
        return CacheManager.guildLocale.get(id);
    }

    getUserLanguage(id: Snowflake): Language | undefined {
        return CacheManager.userLocale.get(id);
    }
}
