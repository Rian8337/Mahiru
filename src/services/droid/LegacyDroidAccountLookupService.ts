import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { Player } from "@rian8337/osu-droid-utilities";
import { DroidHelper } from "@utils/helpers/DroidHelper";
import type {
    DroidAccount,
    IDroidAccountLookupService,
} from "./IDroidAccountLookupService";

// A transitional adapter over `DroidHelper`, which will be replaced once player
// lookups move into a repository over the official database.
@Injectable(dependencyTokens.droidAccountLookupService)
export class LegacyDroidAccountLookupService implements IDroidAccountLookupService {
    async findByUsername(username: string): Promise<DroidAccount | null> {
        const player = await DroidHelper.getPlayer(username, ["id", "email"]);

        // In debug mode the player comes from the osu!droid API, which gives no
        // email.
        if (!player || player instanceof Player) {
            return null;
        }

        return { id: player.id, email: player.email };
    }
}
