import { ScoreRank } from "@rian8337/osu-base";
import consola from "consola";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    MockInstance,
    vi,
} from "vitest";
import { ChallengeRankHelper } from "@utils/helpers/ChallengeRankHelper";

describe("ChallengeRankHelper.isRequirementMet", () => {
    let warn: MockInstance;

    beforeEach(() => {
        warn = vi.spyOn(consola, "warn").mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each<[ScoreRank, string, boolean]>([
        ["XH", "SSH", true],
        ["X", "SSH", false],
        ["XH", "SS", true],
        ["X", "SS", true],
        ["SH", "SS", false],
        ["A", "SS", false],
        ["D", "SSH", false],
        ["XH", "ssh", true],
        ["X", "ssh", false],
        ["SH", "s", true],
        ["S", "SH", false],
        ["X", "X", true],
        ["X", "XH", false],
    ])(
        "rank %s against requirement %s is %s",
        (rank, requirement, expected) => {
            expect(
                ChallengeRankHelper.isRequirementMet(rank, requirement),
            ).toBe(expected);
            expect(warn).not.toHaveBeenCalled();
        },
    );

    it.each<string | number>(["Z", "SSS", "", 0])(
        "fails and logs for the unrecognised requirement %j",
        (requirement) => {
            expect(
                ChallengeRankHelper.isRequirementMet("XH", requirement),
            ).toBe(false);
            expect(warn).toHaveBeenCalledTimes(1);
        },
    );
});
