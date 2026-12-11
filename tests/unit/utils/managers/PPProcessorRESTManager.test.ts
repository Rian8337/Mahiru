import { PPCalculationMethod } from "@enums/utils/PPCalculationMethod";
import { Modes, RequestResponse } from "@rian8337/osu-base";
import { getContainer, useContainer } from "@dependencies/container";
import { createTestContainer } from "@test/setup/createTestContainer";
import consola from "consola";
import type { DependencyContainer } from "tsyringe";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type Mock,
    vi,
} from "vitest";
import { PPProcessorRESTManager } from "@utils/managers/PPProcessorRESTManager";
import { RESTManager } from "@utils/managers/RESTManager";

function response(statusCode: number, body: unknown): RequestResponse {
    return {
        statusCode,
        data: Buffer.from(JSON.stringify(body)),
    } as RequestResponse;
}

describe("PPProcessorRESTManager", () => {
    let request: Mock<typeof RESTManager.request>;
    let previousContainer: DependencyContainer;
    let testContainer: DependencyContainer & AsyncDisposable;

    beforeEach(async () => {
        previousContainer = getContainer();
        testContainer = await createTestContainer();
        useContainer(testContainer);

        request = vi.spyOn(RESTManager, "request");
        vi.spyOn(consola, "error").mockImplementation(() => undefined);
    });

    afterEach(async () => {
        useContainer(previousContainer);
        await testContainer[Symbol.asyncDispose]();
        vi.restoreAllMocks();
    });

    it("maps live and rebalance to the default variants", async () => {
        request.mockResolvedValue(response(404, { error: "not found" }));

        await PPProcessorRESTManager.getPerformanceAttributes(
            1,
            Modes.Droid,
            PPCalculationMethod.rebalance,
        );

        const url = request.mock.calls[0][0].toString();

        expect(url).toMatch(/\/variants\/droid-rebalance\/performance$/);
    });

    it("sends X-Acting-Uid only when acting for a person", async () => {
        request.mockResolvedValue(response(200, []));

        await PPProcessorRESTManager.getVariants(42);
        await PPProcessorRESTManager.getVariants();

        const [acting, anonymous] = request.mock.calls.map(
            ([url, options]) => ({
                url: url.toString(),
                headers: options?.headers as Record<string, string>,
            }),
        );

        expect(acting.url).toBe("http://broker.test/variants");
        expect(acting.headers["X-Api-Key"]).toBe("broker-key");
        expect(acting.headers["X-Acting-Uid"]).toBe("42");
        expect(anonymous.headers).not.toHaveProperty("X-Acting-Uid");
    });

    it("returns null when the broker refuses a variant", async () => {
        request.mockResolvedValue(response(404, { error: "unknown variant" }));

        const result =
            await PPProcessorRESTManager.getPerformanceAttributesForVariant(
                1,
                "missing-variant",
            );

        expect(result).toBeNull();
    });

    it("asks the score service for a variant on behalf of a person", async () => {
        request.mockResolvedValue(response(404, { error: "not found" }));

        await PPProcessorRESTManager.getOnlineScoreAttributesForVariant(
            1,
            "ABC",
            "droid-rebalance",
            true,
            false,
            42,
        );

        const [url, options] = request.mock.calls[0];
        const headers = options?.headers as Record<string, string>;

        expect(url.toString()).toMatch(
            /^http:\/\/scores\.test\/online-scores\?/,
        );
        expect((url as URL).searchParams.get("variant")).toBe(
            "droid-rebalance",
        );
        expect((url as URL).searchParams.get("hash")).toBe("abc");
        expect(headers["X-Api-Key"]).toBe("score-key");
        expect(headers["X-Acting-Uid"]).toBe("42");
    });
});
