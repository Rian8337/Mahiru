/**
 * Gets the route that a button or modal custom id belongs to.
 *
 * A custom id is the route, optionally followed by `#`-separated arguments.
 *
 * @param customId The custom id of the component.
 * @returns The route, which is the part before the first `#`.
 */
export function resolveCustomIdRoute(customId: string): string {
    return customId.split("#")[0];
}

/**
 * Builds the key that a chat input command's subcommand or subcommand group is
 * registered under, which is also the name of its file.
 *
 * @param command The name of the command.
 * @param group The name of the subcommand group, or `null` if there is none.
 * @param subcommand The name of the subcommand, or `null` to build the key of the group.
 * @returns The key, such as `pool-leaderboard-view` for a subcommand in a group.
 */
export function buildSubcommandKey(
    command: string,
    group: string | null,
    subcommand: string | null,
): string {
    return [command, group, subcommand].filter(Boolean).join("-");
}
