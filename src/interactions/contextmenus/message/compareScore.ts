import { Constants } from "@core/Constants";
import { DatabaseManager } from "@database/DatabaseManager";
import { PPCalculationMethod } from "@enums/utils/PPCalculationMethod";
import { ConstantsLocalization } from "@localization/core/constants/ConstantsLocalization";
import { CompareScoreLocalization } from "@localization/interactions/contextmenus/message/compareScore/CompareScoreLocalization";
import { Modes } from "@rian8337/osu-base";
import { EmbedCreator } from "@utils/creators/EmbedCreator";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { CommandHelper } from "@utils/helpers/CommandHelper";
import { DroidHelper } from "@utils/helpers/DroidHelper";
import { InteractionHelper } from "@utils/helpers/InteractionHelper";
import { ReplayHelper } from "@utils/helpers/ReplayHelper";
import { BeatmapManager } from "@utils/managers/BeatmapManager";
import { PPProcessorRESTManager } from "@utils/managers/PPProcessorRESTManager";
import { ProfileManager } from "@utils/managers/ProfileManager";
import {
    GuildMember,
    hideLinkEmbed,
    hyperlink,
    InteractionReplyOptions,
} from "discord.js";
import { MessageContextMenuCommand } from "@structures/core/MessageContextMenuCommand";

export const run: MessageContextMenuCommand["run"] = async (_, interaction) => {
    const localization = new CompareScoreLocalization(
        CommandHelper.getLocale(interaction),
    );

    const beatmapId = BeatmapManager.getBeatmapIDFromMessage(
        interaction.targetMessage,
    );

    if (!beatmapId) {
        interaction.ephemeral = true;

        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation("beatmapNotFound"),
            ),
        });
    }

    const bindInfo =
        await DatabaseManager.elainaDb.collections.userBind.getFromUser(
            interaction.user,
            {
                projection: {
                    _id: 0,
                    uid: 1,
                },
            },
        );

    if (!bindInfo) {
        interaction.ephemeral = true;

        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                new ConstantsLocalization(localization.language).getTranslation(
                    Constants.selfNotBindedReject,
                ),
            ),
        });
    }

    await InteractionHelper.deferReply(interaction);

    const player = await DroidHelper.getPlayer(bindInfo.uid, [
        "id",
        "username",
    ]);

    if (!player) {
        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation("profileNotFound"),
            ),
        });
    }

    const beatmapInfo = await BeatmapManager.getBeatmap(beatmapId);

    if (!beatmapInfo) {
        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation("beatmapNotFound"),
            ),
        });
    }

    const score = await DroidHelper.getScore(
        player.id,
        beatmapInfo.hash,
        false,
        [
            "id",
            "uid",
            "hash",
            "score",
            "total_score",
            "filename",
            "hash",
            "mods",
            "combo",
            "mark",
            "perfect",
            "good",
            "bad",
            "miss",
            "date",
            "slider_head_hit",
            "slider_tick_hit",
            "slider_repeat_hit",
            "slider_end_hit",
        ],
    );

    if (!score) {
        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation("scoreNotFound"),
            ),
        });
    }

    BeatmapManager.setChannelLatestBeatmap(
        interaction.channelId,
        beatmapInfo.hash,
    );

    const droidScoreAttributes =
        await PPProcessorRESTManager.getOnlineScoreAttributes(
            score.uid,
            score.hash,
            Modes.Droid,
            PPCalculationMethod.live,
        );

    const osuScoreAttributes = droidScoreAttributes
        ? await PPProcessorRESTManager.getOnlineScoreAttributes(
              score.uid,
              score.hash,
              Modes.Osu,
              PPCalculationMethod.live,
          )
        : undefined;

    const options: InteractionReplyOptions = {
        content: MessageCreator.createAccept(
            localization.getTranslation("comparePlayDisplay"),
            hyperlink(
                player.username,
                hideLinkEmbed(ProfileManager.getProfileLink(player.id)),
            ),
        ),
        embeds: [
            await EmbedCreator.createRecentPlayEmbed(
                score,
                (interaction.member as GuildMember | null)?.displayColor,
                droidScoreAttributes?.attributes,
                osuScoreAttributes?.attributes,
                localization.language,
            ),
        ],
    };

    void MessageButtonCreator.createRecentScoreButton(
        interaction,
        options,
        beatmapInfo.beatmap,
        score,
        player.username,
        droidScoreAttributes?.attributes.performance,
        osuScoreAttributes?.attributes.performance,
        await ReplayHelper.analyzeReplay(score),
    );
};

export const config: MessageContextMenuCommand["config"] = {
    name: "Compare Score",
};
