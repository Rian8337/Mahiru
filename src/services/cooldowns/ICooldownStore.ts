import type {
    ChannelCooldownKey,
    GlobalCooldownKey,
} from "@services/cooldowns/CooldownKey";

/**
 * Tracks which command cooldowns are currently active.
 */
export interface ICooldownStore {
    /**
     * Checks whether a cooldown is still active.
     *
     * @param key The key of the cooldown.
     * @returns Whether the cooldown with the specified key is active.
     */
    isActive(key: ChannelCooldownKey | GlobalCooldownKey): boolean;

    /**
     * Activates a cooldown for a duration.
     *
     * Activating a key that is already active replaces its expiry, and a
     * duration of zero or less does nothing.
     *
     * @param key The key of the cooldown.
     * @param seconds The duration of the cooldown, in seconds.
     */
    activate(
        key: ChannelCooldownKey | GlobalCooldownKey,
        seconds: number,
    ): void;
}
