import { DatabaseManager } from "@database/DatabaseManager";
import { SlashSubcommand } from "@structures/core/SlashSubcommand";
import { OnButtonPageChange } from "@structures/utils/OnButtonPageChange";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { MessageButtonCreator } from "@utils/creators/MessageButtonCreator";
import { StringHelper } from "@utils/helpers/StringHelper";
import { NumberHelper } from "@utils/helpers/NumberHelper";
import { LeaderboardLocalization } from "@localization/interactions/commands/osu! and osu!droid/leaderboard/LeaderboardLocalization";
import { CommandHelper } from "@utils/helpers/CommandHelper";
import { InteractionHelper } from "@utils/helpers/InteractionHelper";
import { Modes } from "@rian8337/osu-base";
import { inlineCode } from "discord.js";
import { PPVariantManager } from "@utils/managers/PPVariantManager";
import { DefaultPPVariants } from "@utils/pp/DefaultPPVariants";
import { checkVariant, variantRejectionKey } from "@utils/pp/variantChoice";
import { createVariantRejection } from "@utils/pp/variantRejection";

export const run: SlashSubcommand<true>["run"] = async (_, interaction) => {
    const localization = new LeaderboardLocalization(
        CommandHelper.getLocale(interaction),
    );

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

    const res =
        await DatabaseManager.aliceDb.collections.prototypePP.getLeaderboard(
            variant.name,
        );

    if (res.size === 0) {
        return InteractionHelper.reply(interaction, {
            content: MessageCreator.createReject(
                localization.getTranslation("noPrototypeEntriesFound"),
            ),
        });
    }

    const page = NumberHelper.clamp(
        interaction.options.getInteger("page") ?? 1,
        1,
        Math.ceil(res.size / 20),
    );

    const entries = [...res.values()];

    const onPageChange: OnButtonPageChange = async (options, page) => {
        const usernameLengths: number[] = [];

        for (
            let i = 20 * (page - 1);
            i < Math.min(res.size, 20 + 20 * (page - 1));
            ++i
        ) {
            usernameLengths.push(
                StringHelper.getUnicodeStringLength(entries[i].username.trim()),
            );
        }

        const longestUsernameLength = Math.max(...usernameLengths, 16);

        let output = `${"#".padEnd(4)} | ${localization
            .getTranslation("username")
            .padEnd(longestUsernameLength)} | ${localization
            .getTranslation("uid")
            .padEnd(6)} | ${localization.getTranslation("pp")}\n`;

        for (let i = 20 * (page - 1); i < 20 + 20 * (page - 1); ++i) {
            const player = entries.at(i);

            if (player) {
                output += `${(i + 1).toString().padEnd(4)} | ${player.username
                    .trim()
                    .padEnd(longestUsernameLength)} | ${player.uid
                    .toString()
                    .padEnd(6)} | ${player.localPPTotal.toFixed(2)}`;
            } else {
                output += `${"-".padEnd(4)} | ${"-".padEnd(
                    longestUsernameLength,
                )} | ${"-".padEnd(6)} | -`;
            }

            output += "\n";
        }

        options.content = "```c\n" + output + "```";
    };

    MessageButtonCreator.createLimitedButtonBasedPaging(
        interaction,
        {},
        [interaction.user.id],
        page,
        Math.ceil(res.size / 20),
        120,
        onPageChange,
    );
};
