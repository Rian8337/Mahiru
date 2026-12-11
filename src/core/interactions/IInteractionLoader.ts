/**
 * Loads every interaction handler of the bot.
 */
export interface IInteractionLoader {
    /**
     * Loads the handlers in an interactions folder.
     *
     * Each module in the folder is either a legacy handler or a class-based
     * one, and both kinds are loaded. Once everything is loaded, the handlers
     * are validated, and class-based chat input commands are then made
     * available to the legacy command collections.
     *
     * @param root The interactions folder, which holds the `commands`, `contextmenus`,
     * `modals`, `autocomplete` and `buttons` folders of compiled modules. Defaults to
     * the one in the compiled output.
     * @throws If a handler is invalid, with every mistake listed in the message.
     * @throws If a folder cannot be read for a reason other than being missing.
     */
    load(root?: string): Promise<void>;
}
