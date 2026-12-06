/**
 * Loads the events of the bot and their utilities.
 */
export interface IEventLoader {
    /**
     * Loads events and event utilities from the `events` folder.
     *
     * Each event's module is made to listen on the bot, with the bot as the
     * first argument. The bot's `eventUtilities` gets the utilities of each
     * event that has any.
     *
     * @param eventsPath The `events` folder of compiled modules. Defaults to the one in the compiled output.
     * @throws If a module cannot be loaded.
     */
    load(eventsPath?: string): Promise<void>;
}
