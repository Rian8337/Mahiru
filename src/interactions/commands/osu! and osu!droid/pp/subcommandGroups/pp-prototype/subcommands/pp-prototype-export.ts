import { DatabaseManager } from "@database/DatabaseManager";
import { PrototypePP } from "@database/utils/aliceDb/PrototypePP";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { AttachmentBuilder, inlineCode } from "discord.js";
import { CommandHelper } from "@utils/helpers/CommandHelper";
import { SlashSubcommand } from "@structures/core/SlashSubcommand";
import { InteractionHelper } from "@utils/helpers/InteractionHelper";
import { ModValidationHelper } from "@utils/helpers/ModValidationHelper";
import { PPLocalization } from "@localization/interactions/commands/osu!droid Elaina PP Project/pp/PPLocalization";
import { ConstantsLocalization } from "@localization/core/constants/ConstantsLocalization";
import { Constants } from "@core/Constants";
import { ModUtil, Modes } from "@rian8337/osu-base";
import { PPVariantManager } from "@utils/managers/PPVariantManager";
import { DefaultPPVariants } from "@utils/pp/DefaultPPVariants";
import { checkVariant, variantRejectionKey } from "@utils/pp/variantChoice";
import { createVariantRejection } from "@utils/pp/variantRejection";

export const run: SlashSubcommand<true>["run"] = async (_, interaction) => {
    const localization = new PPLocalization(
        CommandHelper.getLocale(interaction),
    );

    const discordid = interaction.options.getUser("user")?.id;
    const uid = interaction.options.getInteger("uid");
    const username = interaction.options.getString("username");

    if ([discordid, uid, username].filter(Boolean).length > 1) {
        interaction.ephemeral = true;

        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation("tooManyOptions"),
            ),
        });
    }

    await InteractionHelper.deferReply(interaction);

    const variantName =
        interaction.options.getString("variant") ??
        DefaultPPVariants.droidRebalance;

    const variant = await PPVariantManager.resolve(
        variantName,
        await PPVariantManager.getActingUid(interaction.user),
    );
    const variantCheck = checkVariant(variant, Modes.Droid);

    // Stored data needs no processor, so an unavailable variant is still readable.
    const rejection = variantRejectionKey(variantCheck, true);

    if (rejection || !variant) {
        return InteractionHelper.reply(interaction, {
            content: createVariantRejection(
                localization,
                rejection ?? "variantNotFound",
                variantName,
                "droid",
            ),
        });
    }

    const dbManager = DatabaseManager.aliceDb.collections.prototypePP;
    const reworkType = variant.name;

    let ppInfo: PrototypePP | null;

    switch (true) {
        case !!uid:
            ppInfo = await dbManager.getFromUid(uid!, reworkType);
            break;

        case !!username:
            ppInfo = await dbManager.getFromUsername(username!, reworkType);
            break;

        default: {
            const bindInfo =
                await DatabaseManager.elainaDb.collections.userBind.getFromUser(
                    // If no arguments are specified, default to self
                    discordid ?? interaction.user.id,
                    { projection: { _id: 0, uid: 1 } },
                );

            if (!bindInfo) {
                return InteractionHelper.reply(interaction, {
                    content: MessageCreator.createReject(
                        new ConstantsLocalization(
                            localization.language,
                        ).getTranslation(
                            discordid
                                ? Constants.userNotBindedReject
                                : Constants.selfNotBindedReject,
                        ),
                    ),
                });
            }

            ppInfo = await dbManager.getFromUid(bindInfo.uid, reworkType);
        }
    }

    if (!ppInfo) {
        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation(
                    uid || username || discordid
                        ? "userInfoNotAvailable"
                        : "selfInfoNotAvailable",
                ),
            ),
        });
    }

    let csvString: string =
        'UID,Username,"Total PP","Previous Total PP",Diff,"Last Update"\n';

    csvString += `${ppInfo.uid},${ppInfo.username},${ppInfo.localPPTotal.toFixed(
        2,
    )},${ppInfo.livePPTotal.toFixed(2)},${(
        ppInfo.localPPTotal - ppInfo.livePPTotal
    ).toFixed(2)},"${new Date(ppInfo.lastUpdate).toUTCString()}"\n\n`;

    csvString +=
        '"Map Name",Mods,Combo,Accuracy,Misses,"Live PP","Local PP",Diff\n';

    // Entries without mods are valid. Stored entries may lack them despite their type.
    const entries = [...ppInfo.pp.values()].filter(
        (entry) =>
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            !entry.mods ||
            ModValidationHelper.hasValidMods(
                entry.mods,
                "prototype pp entry",
                entry,
            ),
    );

    for (const pp of entries) {
        const modstring = pp.mods
            ? ModUtil.modsToOrderedString(
                  ModUtil.deserializeMods(pp.mods),
                  false,
              )
            : "NM";

        csvString += `"${pp.title.replace(/"/g, '""')}","${modstring}",${
            pp.combo
        },${pp.accuracy},${pp.miss},${pp.live.performance.total},${pp.local.performance.total},${(
            pp.local.performance.total - pp.live.performance.total
        ).toFixed(2)}\n`;
    }

    const attachment = new AttachmentBuilder(Buffer.from(csvString), {
        name: `prototype_${ppInfo.uid}_${new Date().toUTCString()}.csv`,
    });

    InteractionHelper.reply(interaction, {
        files: [attachment],
    });
};
