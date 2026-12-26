import { Player } from "@rian8337/osu-droid-utilities";

/**
 * Creates a player as the osu!droid API gives one, without any data.
 *
 * @returns The player, which is an instance of `Player`.
 */
export function createFakePlayer(): Player {
    // The constructor needs a whole API response, and only the class of the
    // player is read. The cast is needed because `Object.create` returns `any`.
    return Object.create(Player.prototype) as Player;
}
