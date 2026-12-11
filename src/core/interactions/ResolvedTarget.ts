import type { BaseInteraction } from "discord.js";
import type { InteractionHandlerContext } from "./InteractionHandlerContext";
import type { InteractionKind } from "./InteractionKind";
import type { Permission } from "./Permission";

/**
 * The handler that an interaction resolved to, together with what its metadata
 * says about how to run it.
 *
 * For a chat input command, the metadata of the command, its subcommand group
 * and its subcommand are combined.
 */
export interface ResolvedTarget {
    /**
     * The kind of handler.
     */
    readonly kind: InteractionKind;

    /**
     * The name to use for the handler in usage logs. This is the command name,
     * or the route of the custom id for a button or modal submission.
     */
    readonly logName: string;

    /**
     * The permissions that the command itself requires. The permissions of a
     * subcommand group or subcommand are not included, as running the target
     * checks them.
     */
    readonly topLevelPermissions?: Permission[];

    /**
     * The longest cooldown among the handlers, in seconds.
     */
    readonly cooldownSeconds: number;

    /**
     * Whether any handler asks to reply in private.
     */
    readonly replyEphemeral: boolean;

    /**
     * Whether to instantly defer the interaction in debug mode. This is `true`
     * unless any handler opts out.
     */
    readonly instantDeferInDebug: boolean;

    /**
     * The key of the subcommand group, for a chat input command that was run
     * through one.
     */
    readonly group?: string;

    /**
     * The key of the subcommand, for a chat input command that was run through
     * one.
     */
    readonly subcommand?: string;

    /**
     * Runs the handler.
     *
     * @param context The interaction that was resolved to this target and its surrounding context.
     * @throws If the interaction is not of this target's kind.
     */
    run(context: InteractionHandlerContext<BaseInteraction>): Promise<void>;
}
