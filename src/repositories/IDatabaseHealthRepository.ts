/**
 * Checks that the bot's databases respond.
 */
export interface IDatabaseHealthRepository {
    /**
     * Pings Elaina DB.
     *
     * @throws When the database does not respond.
     */
    pingElainaDb(): Promise<void>;

    /**
     * Pings Alice DB.
     *
     * @throws When the database does not respond.
     */
    pingAliceDb(): Promise<void>;
}
