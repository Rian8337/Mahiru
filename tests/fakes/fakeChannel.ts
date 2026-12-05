import { ChannelType, type Snowflake } from "discord.js";
import { createStrictProxy } from "./createStrictProxy";

export interface FakeChannel {
    readonly id: Snowflake;
    readonly type: ChannelType;
    readonly guildId: Snowflake | null;
    readonly parentId: Snowflake | null;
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
 * Reading a property the fake does not define throws.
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
        isThread: () => isThread,
        isDMBased: () => isDMBased,
        isSendable: () => isTextBased,
        isTextBased: () => isTextBased,
        isVoiceBased: () => isVoiceBased,
        toString: () => `<#${id}>`,
    };

    return createStrictProxy("Fake channel", members);
}
