/**
 * How long each backend took to respond, in milliseconds.
 */
export interface PingLatencies {
    /**
     * The websocket ping to Discord.
     */
    readonly discordWs: number;

    /**
     * The time the osu!droid server took to respond.
     */
    readonly droidServer: number;

    /**
     * The time Elaina DB took to respond.
     */
    readonly elainaDb: number;

    /**
     * The time Alice DB took to respond.
     */
    readonly aliceDb: number;
}

/**
 * Measures how responsive the services the bot depends on are.
 */
export interface IPingService {
    /**
     * Measures the latency of Discord, the osu!droid server and both databases.
     *
     * The timings of the osu!droid server and the databases are rounded to
     * whole milliseconds.
     *
     * @returns The latencies.
     * @throws When the osu!droid server or a database does not respond.
     */
    measureLatencies(): Promise<PingLatencies>;
}
