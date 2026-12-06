/**
 * The startup work that the legacy managers and helpers do.
 */
export interface ILegacyStartup {
    /**
     * Loads the locale preferences that are kept in the database.
     */
    loadLocales(): Promise<void>;

    /**
     * Loads the anniversary trivia questions.
     */
    loadAnniversaryTrivia(): Promise<void>;

    /**
     * Initializes the legacy utilities, which need the bot to be logged in.
     */
    initUtilities(): Promise<void>;
}
