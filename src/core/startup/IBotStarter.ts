/**
 * Brings the bot to the point where it is logged in and handling events.
 */
export interface IBotStarter {
    /**
     * Loads the locales and the interactions and events, logs the bot in, and
     * then initializes the utilities and registers the deploy commands.
     *
     * @throws If a step fails, such as invalid interaction handlers or a failed login. The steps after it do not run.
     */
    start(): Promise<void>;
}
