import { DroidAPIRequestBuilder, RequestResponse } from "@rian8337/osu-base";
import { getContainer, useContainer } from "@dependencies/container";
import { createTestContainer } from "@test/setup/createTestContainer";
import consola from "consola";
import type { DependencyContainer } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IllegalMap } from "@database/utils/aliceDb/IllegalMap";

const database = vi.hoisted(() => ({
    scores: [] as { id: number; mods: string }[],
    updateOne: vi.fn(),
}));

vi.mock("@database/official/OfficialDatabasePool", () => ({
    getOfficialPool: () => ({
        query: () => Promise.resolve([database.scores.slice(0, 100)]),
    }),
}));

vi.mock("@database/DatabaseManager", () => ({
    DatabaseManager: {
        aliceDb: {
            collections: { illegalMap: { updateOne: database.updateOne } },
        },
    },
}));

function score(id: number, mods: string) {
    return {
        id,
        uid: id,
        username: "player",
        filename: "beatmap",
        score: 1,
        combo: 1,
        mark: "A",
        mods,
        accuracy: 1,
        perfect: 1,
        good: 0,
        bad: 0,
        miss: 0,
        date: new Date(),
        hash: "hash",
        slider_head_hit: null,
        slider_tick_hit: null,
        slider_repeat_hit: null,
        slider_end_hit: null,
        pp: 1,
        pp_multiplier: 1,
    };
}

describe("IllegalMap.scanAndDelete", () => {
    const wiped: number[] = [];
    let previousContainer: DependencyContainer;
    let testContainer: DependencyContainer & AsyncDisposable;

    beforeEach(async () => {
        previousContainer = getContainer();
        testContainer = await createTestContainer();
        useContainer(testContainer);

        wiped.length = 0;
        vi.spyOn(consola, "warn").mockImplementation(() => undefined);
        // The URL cannot be built without a key.
        DroidAPIRequestBuilder.setAPIKey("test");

        // Wiping a score removes it from the leaderboard.
        vi.spyOn(
            DroidAPIRequestBuilder.prototype,
            "sendRequest",
        ).mockImplementation(function (this: DroidAPIRequestBuilder) {
            const id = Number(
                new URL(this.buildURL()).searchParams.get("scoreid"),
            );

            wiped.push(id);
            database.scores = database.scores.filter((s) => s.id !== id);

            return Promise.resolve({ statusCode: 200 } as RequestResponse);
        });
    });

    afterEach(async () => {
        useContainer(previousContainer);
        await testContainer[Symbol.asyncDispose]();
        vi.restoreAllMocks();
    });

    it("wipes every score, including those with invalid mods", async () => {
        database.scores = [
            score(1, "[]"),
            score(2, '[{"acronym":"ZZ"}]'),
            score(3, "not json"),
        ];

        await new IllegalMap({ hash: "hash" }).scanAndDelete();

        expect(wiped).toEqual([1, 2, 3]);
        expect(database.updateOne).toHaveBeenCalledWith(
            { hash: "hash" },
            { $set: { deleteDone: true } },
        );
    });
});
