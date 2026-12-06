import { createFakeLogger } from "@test/fakes";
import { describe, expect, it, vi } from "vitest";

describe("createFakeLogger", () => {
    it("makes every method a mock", () => {
        const logger = createFakeLogger();

        for (const method of [
            logger.info,
            logger.success,
            logger.warn,
            logger.error,
        ]) {
            expect(vi.isMockFunction(method)).toBe(true);
        }
    });

    it("records what was logged", () => {
        const logger = createFakeLogger();

        logger.info("hello %s", "world");

        expect(logger.info).toHaveBeenCalledWith("hello %s", "world");
        expect(logger.warn).not.toHaveBeenCalled();
    });
});
