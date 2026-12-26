import type { Snowflake } from "discord.js";

/**
 * Why an account rebind cannot be requested.
 */
export enum AccountRebindRejection {
    PlayerNotFound,
    IncorrectEmail,
    AccountNotBound,
    AlreadyBoundToUser,
}

/**
 * What a user gave to request an account rebind.
 */
export interface AccountRebindRequest {
    /**
     * The Discord ID of the user who asks.
     */
    readonly userId: Snowflake;

    /**
     * The username of the osu!droid account.
     */
    readonly username: string;

    /**
     * The email of the osu!droid account.
     */
    readonly email: string;

    /**
     * Why the user wants the rebind.
     */
    readonly reason: string;
}

/**
 * A support ticket that is ready to be created.
 */
export interface PreparedTicket {
    /**
     * The title of the ticket.
     */
    readonly title: string;

    /**
     * The description of the ticket.
     */
    readonly description: string;

    /**
     * The Discord IDs of the users to assign to the ticket.
     */
    readonly assigneeIds: Snowflake[];
}

/**
 * The outcome of preparing the ticket of an account rebind.
 */
export type AccountRebindResult =
    | { readonly ticket: PreparedTicket }
    | { readonly rejection: AccountRebindRejection };

/**
 * Handles requests to move an osu!droid account to another Discord account.
 */
export interface IAccountRebindService {
    /**
     * Checks a rebind request and prepares its support ticket.
     *
     * @param request What the user gave.
     * @returns The ticket, or why there is none.
     */
    prepareTicket(request: AccountRebindRequest): Promise<AccountRebindResult>;
}
