/**
 * Checks that the osu!droid server responds.
 */
export interface IDroidServerHealthClient {
    /**
     * Sends a request to the osu!droid server.
     *
     * @throws When the server cannot be reached.
     */
    ping(): Promise<void>;
}
