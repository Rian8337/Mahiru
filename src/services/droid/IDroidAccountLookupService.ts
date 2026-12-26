/**
 * An osu!droid account.
 */
export interface DroidAccount {
    /**
     * The UID of the account.
     */
    readonly id: number;

    /**
     * The email that the account was registered with.
     */
    readonly email: string;
}

/**
 * Looks up osu!droid accounts.
 */
export interface IDroidAccountLookupService {
    /**
     * Finds an account by its username.
     *
     * @param username The username of the account.
     * @returns The account, or `null` if there is none that can be used. In
     * debug mode it is always `null`, because no email can be read.
     */
    findByUsername(username: string): Promise<DroidAccount | null>;
}
