import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { LocaleHelper } from "@utils/helpers/LocaleHelper";
import { AnniversaryTriviaManager } from "@utils/managers/AnniversaryTriviaManager";
// This wrapper exists to call the legacy `CommandUtilManager.init`.
// oxlint-disable-next-line eslint/no-restricted-imports
import { CommandUtilManager } from "@utils/managers/CommandUtilManager";
import { LoungeLockManager } from "@utils/managers/LoungeLockManager";
import { ProfileManager } from "@utils/managers/ProfileManager";
import { PunishmentManager } from "@utils/managers/PunishmentManager";
import type { ILegacyStartup } from "./ILegacyStartup";

// Wraps the legacy statics, so that the startup can be tested without them.
// Each method goes away when its static is migrated to a service.
@Injectable(dependencyTokens.legacyStartup)
export class LegacyStartup implements ILegacyStartup {
    loadLocales() {
        return LocaleHelper.loadLocales();
    }

    loadAnniversaryTrivia() {
        return AnniversaryTriviaManager.init();
    }

    async initUtilities() {
        ProfileManager.init();
        await CommandUtilManager.init();
        await LoungeLockManager.init();
        await PunishmentManager.init();
    }
}
