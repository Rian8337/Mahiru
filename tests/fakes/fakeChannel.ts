import { ChannelType, type Snowflake } from "discord.js";
import { createStrictProxy } from "./createStrictProxy";

export interface FakeChannel {
    readonly id: Snowflake;
    readonly type: ChannelType;
    readonly guildId: Snowflake | null;
    readonly parentId: Snowflake | null;

    /**
     * The name of a guild channel. It is only defined when the channel was
     * created with one, and never for a DM channel.
     */
    readonly name?: string;
    isThread(): boolean;
    isDMBased(): boolean;
    isSendable(): boolean;
    isTextBased(): boolean;
    isVoiceBased(): boolean;
    toString(): string;
}

export interface FakeChannelOptions {
    readonly id?: Snowflake;
    readonly type?: ChannelType;
    readonly guildId?: Snowflake | null;

    /**
     * The parent channel of a thread. Ignored for other channel types.
     */
    readonly parentId?: Snowflake | null;

    /**
     * The name of the channel. Ignored for DM channels, which have none.
     */
    readonly name?: string;
}

const threadTypes: ReadonlySet<ChannelType> = new Set([
    ChannelType.PublicThread,
    ChannelType.PrivateThread,
    ChannelType.AnnouncementThread,
]);

const dmTypes: ReadonlySet<ChannelType> = new Set([
    ChannelType.DM,
    ChannelType.GroupDM,
]);

const voiceTypes: ReadonlySet<ChannelType> = new Set([
    ChannelType.GuildVoice,
    ChannelType.GuildStageVoice,
]);

/**
 * Creates a fake channel of a kind the bot branches on.
 *
 * Reading a property the fake does not define throws, which includes `name`
 * when none was given.
 *
 * @param options Overrides for the defaults. The channel is a guild text
 * channel in the guild `"guild"` by default, and has no guild in a DM.
 * @returns The fake channel.
 */
export function createFakeChannel({
    id = "channel",
    type = ChannelType.GuildText,
    guildId = dmTypes.has(type) ? null : "guild",
    parentId = null,
    name,
}: FakeChannelOptions = {}): FakeChannel {
    const isThread = threadTypes.has(type);
    const isDMBased = dmTypes.has(type);
    const isVoiceBased = voiceTypes.has(type);
    const isTextBased =
        type === ChannelType.GuildText ||
        type === ChannelType.GuildAnnouncement ||
        isThread ||
        isDMBased ||
        isVoiceBased;

    const members: FakeChannel = {
        id,
        type,
        guildId,
        parentId: isThread ? parentId : null,
        ...(name !== undefined && !isDMBased ? { name } : {}),
        isThread: () => isThread,
        isDMBased: () => isDMBased,
        isSendable: () => isTextBased,
        isTextBased: () => isTextBased,
        isVoiceBased: () => isVoiceBased,
        toString: () => `<#${id}>`,
    };

    return createStrictProxy("Fake channel", members);
}
