import { ScoreRank, ScoreRankUtil } from "@rian8337/osu-base";
import { consola } from "consola";

/**
 * A helper for the rank requirements of challenges.
 */
export abstract class ChallengeRankHelper {
    private static readonly ranks: readonly string[] = [
        "XH",
        "X",
        "SH",
        "S",
        "A",
        "B",
        "C",
        "D",
    ] satisfies ScoreRank[];

    /**
     * Rank names that challenge requirements use in place of the game's names.
     */
    private static readonly legacyNames: Readonly<
        Partial<Record<string, ScoreRank>>
    > = {
        SSH: "XH",
        SS: "X",
    };

    /**
     * Checks whether a rank fulfills a rank requirement of a challenge.
     *
     * @param rank The achieved rank.
     * @param requirement The stored requirement value.
     * @returns Whether the rank is at least as good as the requirement. An unrecognised requirement
     * is logged and never fulfilled.
     */
    static isRequirementMet(
        rank: ScoreRank,
        requirement: string | number,
    ): boolean {
        const name = String(requirement).toUpperCase();
        const requiredRank = this.legacyNames[name] ?? name;

        if (!this.isRank(requiredRank)) {
            consola.warn(
                `Unrecognised challenge rank requirement: ${JSON.stringify(requirement)}`,
            );

            return false;
        }

        return (
            ScoreRankUtil.getValue(rank) >=
            ScoreRankUtil.getValue(requiredRank)
        );
    }

    private static isRank(value: string): value is ScoreRank {
        return this.ranks.includes(value);
    }
}
