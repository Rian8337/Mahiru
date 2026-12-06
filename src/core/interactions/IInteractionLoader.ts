/**
 * Loads every interaction handler of the bot.
 */
export interface IInteractionLoader {
    /**
     * Loads the handlers in an interactions folder.
     *
     * Each module is a legacy handler or a class-based one, and is handed to
     * the registry, which gives it to the router of its kind. Class-based
     * handlers are resolved from the container first. Once everything is
     * loaded, the registry is validated, and then makes class-based chat input
     * commands visible to the legacy collections.
     *
     * @param root The interactions folder, which holds the `commands`, `contextmenus`,
     * `modals`, `autocomplete` and `buttons` folders of compiled modules. Defaults to
     * the one in the compiled output.
     * @throws If the registry finds mistakes in the handlers.
     */
    load(root?: string): Promise<void>;
}
