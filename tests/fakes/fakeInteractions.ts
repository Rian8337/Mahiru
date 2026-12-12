import {
    ApplicationCommandOptionType,
    Collection,
    DiscordjsError,
    DiscordjsErrorCodes,
    ChannelType,
    Locale,
    PermissionsBitField,
    type APIInteractionGuildMember,
    type AutocompleteInteraction,
    type ButtonInteraction,
    type ChannelSelectMenuInteraction,
    type ChatInputCommandInteraction,
    type Guild,
    type GuildMember,
    type Message,
    type MessageContextMenuCommandInteraction,
    type ModalSubmitInteraction,
    type PermissionsString,
    type StringSelectMenuInteraction,
    type GuildBasedChannel,
    type Role,
    type Snowflake,
    type User,
    type UserContextMenuCommandInteraction,
} from "discord.js";
import { vi } from "vitest";
import { createStrictProxy } from "./createStrictProxy";
import { createFakeChannel, type FakeChannel } from "./fakeChannel";
import { createFakeGuild } from "./fakeGuild";
import { createFakeMember } from "./fakeMember";
import { createFakeUser } from "./fakeUser";

type OptionValue = string | number | boolean | User | FakeChannel | Role | null;

// The object values are told apart by members that only one of them has. The
// `in` operator does not trip the strict proxy of a fake channel.
function isUserValue(value: NonNullable<OptionValue>): value is User {
    return typeof value === "object" && "tag" in value;
}

function isChannelValue(value: NonNullable<OptionValue>): value is FakeChannel {
    return typeof value === "object" && "isThread" in value;
}

function isRoleValue(value: NonNullable<OptionValue>): value is Role {
    return (
        typeof value === "object" &&
        !isUserValue(value) &&
        !isChannelValue(value)
    );
}

interface FakeInteractionOptions {
    readonly user?: User;

    /**
     * The guild member who triggered the interaction. It is a raw member for a
     * guild that is not cached.
     */
    readonly member?: GuildMember | APIInteractionGuildMember | null;
    readonly guildId?: Snowflake | null;

    /**
     * The guild the interaction happened in.
     */
    readonly guild?: Guild | null;

    /**
     * The channel the interaction happened in.
     */
    readonly channel?: FakeChannel | null;
    readonly locale?: Locale;
    readonly memberPermissions?: readonly PermissionsString[];
}

export interface FakeChatInputOptions extends FakeInteractionOptions {
    readonly commandName: string;
    readonly subcommand?: string;
    readonly group?: string;
    readonly options?: Readonly<Record<string, OptionValue>>;
}

export interface FakeButtonOptions extends FakeInteractionOptions {
    readonly customId: string;
}

export interface FakeStringSelectMenuOptions extends FakeInteractionOptions {
    readonly customId: string;
}

export interface FakeChannelSelectMenuOptions extends FakeInteractionOptions {
    /**
     * The channels the user picked.
     */
    readonly channels: readonly (FakeChannel | GuildBasedChannel)[];
}

export interface FakeModalOptions extends FakeInteractionOptions {
    readonly customId: string;

    /**
     * The submitted text inputs, by custom id.
     */
    readonly fields: Readonly<Record<string, string>>;
}

export interface FakeUserContextMenuOptions extends FakeInteractionOptions {
    readonly commandName: string;
    readonly targetUser: User;
}

export interface FakeMessageContextMenuOptions extends FakeInteractionOptions {
    readonly commandName: string;
    readonly targetMessage: Message;
}

export interface FakeAutocompleteOptions extends FakeInteractionOptions {
    readonly commandName: string;
    readonly subcommand?: string;
    readonly group?: string;
    readonly focused: {
        readonly name: string;
        readonly value: string;
        readonly type?: ApplicationCommandOptionType;
    };
}

const typeGuardNames = [
    "isAnySelectMenu",
    "isAutocomplete",
    "isButton",
    "isChannelSelectMenu",
    "isChatInputCommand",
    "isCommand",
    "isContextMenuCommand",
    "isMentionableSelectMenu",
    "isMessageComponent",
    "isMessageContextMenuCommand",
    "isModalSubmit",
    "isPrimaryEntryPointCommand",
    "isRepliable",
    "isRoleSelectMenu",
    "isStringSelectMenu",
    "isUserContextMenuCommand",
    "isUserSelectMenu",
] as const;

type TypeGuardName = (typeof typeGuardNames)[number];

function buildTypeGuards(
    trueGuards: readonly TypeGuardName[],
): Record<string, () => boolean> {
    return Object.fromEntries(
        typeGuardNames.map((name) => [name, () => trueGuards.includes(name)]),
    );
}

// The fake's state lives in a closure so that getters on the members always
// reflect it, whatever the `vi.fn` implementations were reset to.
function buildCommonMembers(options: FakeInteractionOptions) {
    const guildId = options.guildId === undefined ? "guild" : options.guildId;
    const user = options.user ?? createFakeUser();

    const channel =
        options.channel === undefined
            ? createFakeChannel(
                  guildId === null ? { type: ChannelType.DM } : { guildId },
              )
            : options.channel;

    const guild =
        options.guild === undefined
            ? guildId === null
                ? null
                : createFakeGuild({ id: guildId })
            : options.guild;

    const memberPermissions =
        options.memberPermissions === undefined
            ? guildId === null
                ? null
                : new PermissionsBitField()
            : new PermissionsBitField([...options.memberPermissions]);

    const member =
        options.member === undefined
            ? guildId === null
                ? null
                : createFakeMember({ user, guildId })
            : options.member;

    return {
        user,
        member,
        guildId,
        guild,
        channel,
        channelId: channel?.id ?? null,
        locale: options.locale ?? Locale.EnglishUS,
        memberPermissions,
        ephemeral: null,
        inGuild: () => guildId !== null,
        // Like discord.js, a guild interaction is cached only if it has both.
        inCachedGuild: () => Boolean(guild && member),
    };
}

interface ResponseState {
    deferred: boolean;
    replied: boolean;
}

// The guards mirror discord.js, which rejects a second response and an edit
// before any response. They run inside the `vi.fn` implementations so that
// they survive `mockReset`.
//
// `DiscordjsError` is exported, but its constructor is typed as private, so
// `Reflect.construct` builds the same error (name, message and `code`) that
// discord.js throws.
function buildResponseError(
    code:
        | DiscordjsErrorCodes.InteractionAlreadyReplied
        | DiscordjsErrorCodes.InteractionNotReplied,
): Error {
    return Reflect.construct(DiscordjsError, [code]);
}

function assertNotResponded(state: ResponseState) {
    if (state.deferred || state.replied) {
        throw buildResponseError(DiscordjsErrorCodes.InteractionAlreadyReplied);
    }
}

function assertResponded(state: ResponseState) {
    if (!state.deferred && !state.replied) {
        throw buildResponseError(DiscordjsErrorCodes.InteractionNotReplied);
    }
}

// The state lives in a closure so that the accessors always reflect it, and
// `deferred` and `replied` stay assignable like they are in discord.js.
function buildResponseMembers(state: ResponseState) {
    return {
        get deferred() {
            return state.deferred;
        },
        set deferred(value: boolean) {
            state.deferred = value;
        },
        get replied() {
            return state.replied;
        },
        set replied(value: boolean) {
            state.replied = value;
        },
        reply: vi.fn(async (_options?: unknown) => {
            assertNotResponded(state);

            state.replied = true;

            return { resource: { message: {} } };
        }),
        deferReply: vi.fn(async (_options?: unknown) => {
            assertNotResponded(state);

            state.deferred = true;

            return {};
        }),
        editReply: vi.fn(async (_options?: unknown) => {
            assertResponded(state);

            state.replied = true;

            return {};
        }),
        deleteReply: vi.fn(async (_message?: unknown) => {
            assertResponded(state);
        }),
    };
}

function buildModalShowing(state: ResponseState) {
    return {
        showModal: vi.fn(async (_modal?: unknown) => {
            assertNotResponded(state);

            state.replied = true;
        }),
    };
}

function buildUpdateDeferral(state: ResponseState) {
    return {
        deferUpdate: vi.fn(async (_options?: unknown) => {
            assertNotResponded(state);

            state.deferred = true;

            return {};
        }),
    };
}

function inferOptionType(value: string | number | boolean) {
    switch (typeof value) {
        case "string":
            return ApplicationCommandOptionType.String;
        case "number":
            return Number.isInteger(value)
                ? ApplicationCommandOptionType.Integer
                : ApplicationCommandOptionType.Number;
        case "boolean":
            return ApplicationCommandOptionType.Boolean;
    }
}

function buildOptionDatum(name: string, value: NonNullable<OptionValue>) {
    if (isUserValue(value)) {
        return {
            name,
            type: ApplicationCommandOptionType.User,
            user: value,
            value: value.id,
        };
    }

    if (isChannelValue(value)) {
        return {
            name,
            type: ApplicationCommandOptionType.Channel,
            channel: value,
            value: value.id,
        };
    }

    if (isRoleValue(value)) {
        return {
            name,
            type: ApplicationCommandOptionType.Role,
            role: value,
            value: value.id,
        };
    }

    return { name, type: inferOptionType(value), value };
}

function buildOptionData(
    values: Readonly<Record<string, OptionValue>>,
    subcommand: string | undefined,
    group: string | undefined,
) {
    const data: unknown[] = Object.entries(values).flatMap(([name, value]) =>
        value === null ? [] : [buildOptionDatum(name, value)],
    );

    const nested = subcommand
        ? [
              {
                  name: subcommand,
                  type: ApplicationCommandOptionType.Subcommand,
                  options: data,
              },
          ]
        : data;

    return group
        ? [
              {
                  name: group,
                  type: ApplicationCommandOptionType.SubcommandGroup,
                  options: nested,
              },
          ]
        : nested;
}

function buildSubcommandMembers(
    subcommand: string | undefined,
    group: string | undefined,
) {
    return {
        getSubcommand: (required = true) => {
            if (subcommand === undefined && required) {
                throw new Error("No subcommand is present");
            }

            return subcommand ?? null;
        },
        getSubcommandGroup: (required = false) => {
            if (group === undefined && required) {
                throw new Error("No subcommand group is present");
            }

            return group ?? null;
        },
    };
}

function buildOptionReader<T extends NonNullable<OptionValue>>(
    values: Readonly<Record<string, OptionValue>>,
    name: string,
    required: boolean,
    typeName: string,
    isType: (value: NonNullable<OptionValue>) => value is T,
): T | null {
    const value = values[name];

    if (value === undefined || value === null) {
        if (required) {
            throw new Error(`Required option "${name}" is missing`);
        }

        return null;
    }

    if (!isType(value)) {
        throw new Error(`Option "${name}" is not ${typeName}`);
    }

    return value;
}

function buildChatInputOptions(
    values: Readonly<Record<string, OptionValue>>,
    subcommand: string | undefined,
    group: string | undefined,
) {
    return {
        ...buildSubcommandMembers(subcommand, group),
        data: buildOptionData(values, subcommand, group),
        getString: (name: string, required = false) =>
            buildOptionReader(
                values,
                name,
                required,
                "a string",
                (value): value is string => typeof value === "string",
            ),
        getInteger: (name: string, required = false) =>
            buildOptionReader(
                values,
                name,
                required,
                "an integer",
                (value): value is number => Number.isInteger(value),
            ),
        getNumber: (name: string, required = false) =>
            buildOptionReader(
                values,
                name,
                required,
                "a number",
                (value): value is number => typeof value === "number",
            ),
        getBoolean: (name: string, required = false) =>
            buildOptionReader(
                values,
                name,
                required,
                "a boolean",
                (value): value is boolean => typeof value === "boolean",
            ),
        getUser: (name: string, required = false) =>
            buildOptionReader(values, name, required, "a user", isUserValue),
        getChannel: (name: string, required = false) =>
            buildOptionReader(
                values,
                name,
                required,
                "a channel",
                isChannelValue,
            ),
        getRole: (name: string, required = false) =>
            buildOptionReader(values, name, required, "a role", isRoleValue),
    };
}

// Copies property descriptors instead of values, because spreading would read
// the getters once and freeze `deferred` and `replied`.
function mergeMembers(...parts: object[]): object {
    const merged = {};

    for (const part of parts) {
        Object.defineProperties(merged, Object.getOwnPropertyDescriptors(part));
    }

    return merged;
}

// The cast of every fake: the members are only those handlers read, so
// the object is not a full discord.js interaction.
function finalizeFake<T>(...parts: object[]): T {
    return createStrictProxy(
        "Fake interaction",
        mergeMembers(...parts),
    ) as unknown as T;
}

/**
 * Creates a fake slash command interaction.
 *
 * Only what handlers read is defined, and reading anything else throws.
 *
 * @param options What the interaction carries. The user is a fake user in the
 * guild `"guild"` with a guild text channel and the `en-US` locale by default.
 * @returns The fake interaction, typed as a discord.js `ChatInputCommandInteraction`.
 */
export function createFakeChatInput({
    commandName,
    subcommand,
    group,
    options = {},
    ...common
}: FakeChatInputOptions): ChatInputCommandInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards(["isChatInputCommand", "isCommand", "isRepliable"]),
        buildResponseMembers(state),
        buildModalShowing(state),
        {
            commandName,
            options: buildChatInputOptions(options, subcommand, group),
        },
    );
}

/**
 * Creates a fake button interaction.
 *
 * @param options What the interaction carries.
 * @returns The fake interaction, typed as a discord.js `ButtonInteraction`.
 */
export function createFakeButton({
    customId,
    ...common
}: FakeButtonOptions): ButtonInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards(["isButton", "isMessageComponent", "isRepliable"]),
        buildResponseMembers(state),
        buildModalShowing(state),
        buildUpdateDeferral(state),
        {
            customId,
        },
    );
}

/**
 * Creates a fake string select menu interaction.
 *
 * @param options What the interaction carries.
 * @returns The fake interaction, typed as a discord.js `StringSelectMenuInteraction`.
 */
export function createFakeStringSelectMenu({
    customId,
    ...common
}: FakeStringSelectMenuOptions): StringSelectMenuInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards([
            "isStringSelectMenu",
            "isAnySelectMenu",
            "isMessageComponent",
            "isRepliable",
        ]),
        buildResponseMembers(state),
        buildModalShowing(state),
        buildUpdateDeferral(state),
        {
            customId,
        },
    );
}

/**
 * Creates a fake channel select menu interaction.
 *
 * @param options What the interaction carries, including the picked channels.
 * @returns The fake interaction, typed as a discord.js `ChannelSelectMenuInteraction`.
 */
export function createFakeChannelSelectMenu({
    channels,
    ...common
}: FakeChannelSelectMenuOptions): ChannelSelectMenuInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards([
            "isChannelSelectMenu",
            "isAnySelectMenu",
            "isMessageComponent",
            "isRepliable",
        ]),
        buildResponseMembers(state),
        buildModalShowing(state),
        buildUpdateDeferral(state),
        {
            channels: new Collection(
                channels.map((channel) => [channel.id, channel]),
            ),
        },
    );
}

/**
 * Creates a fake modal submission.
 *
 * @param options What the interaction carries, including the submitted fields.
 * @returns The fake interaction, typed as a discord.js `ModalSubmitInteraction`.
 */
export function createFakeModal({
    customId,
    fields,
    ...common
}: FakeModalOptions): ModalSubmitInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards(["isModalSubmit", "isRepliable"]),
        buildResponseMembers(state),
        buildUpdateDeferral(state),
        {
            customId,
            fields: {
                getTextInputValue: (name: string) => {
                    const value = fields[name];

                    if (value === undefined) {
                        throw new Error(`Field "${name}" is missing`);
                    }

                    return value;
                },
            },
        },
    );
}

/**
 * Creates a fake user context menu interaction.
 *
 * @param options What the interaction carries.
 * @returns The fake interaction, typed as a discord.js `UserContextMenuCommandInteraction`.
 */
export function createFakeUserContextMenu({
    commandName,
    targetUser,
    ...common
}: FakeUserContextMenuOptions): UserContextMenuCommandInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards([
            "isUserContextMenuCommand",
            "isContextMenuCommand",
            "isCommand",
            "isRepliable",
        ]),
        buildResponseMembers(state),
        buildModalShowing(state),
        {
            commandName,
            targetUser,
        },
    );
}

/**
 * Creates a fake message context menu interaction.
 *
 * @param options What the interaction carries.
 * @returns The fake interaction, typed as a discord.js `MessageContextMenuCommandInteraction`.
 */
export function createFakeMessageContextMenu({
    commandName,
    targetMessage,
    ...common
}: FakeMessageContextMenuOptions): MessageContextMenuCommandInteraction {
    const state = { deferred: false, replied: false };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards([
            "isMessageContextMenuCommand",
            "isContextMenuCommand",
            "isCommand",
            "isRepliable",
        ]),
        buildResponseMembers(state),
        buildModalShowing(state),
        {
            commandName,
            targetMessage,
        },
    );
}

/**
 * Creates a fake autocomplete interaction.
 *
 * It can only be answered with `respond`.
 *
 * @param options What the interaction carries, including the focused option.
 * @returns The fake interaction, typed as a discord.js `AutocompleteInteraction`.
 */
export function createFakeAutocomplete({
    commandName,
    subcommand,
    group,
    focused,
    ...common
}: FakeAutocompleteOptions): AutocompleteInteraction {
    const focusedOption = {
        name: focused.name,
        value: focused.value,
        type: focused.type ?? ApplicationCommandOptionType.String,
        focused: true,
    };

    return finalizeFake(
        buildCommonMembers(common),
        buildTypeGuards(["isAutocomplete"]),
        {
            respond: vi.fn(async (_choices?: unknown) => undefined),
            commandName,
            options: {
                ...buildSubcommandMembers(subcommand, group),
                getFocused: (full = false) =>
                    full ? focusedOption : focusedOption.value,
            },
        },
    );
}
