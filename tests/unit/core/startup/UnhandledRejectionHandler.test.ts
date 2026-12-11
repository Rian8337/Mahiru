import { dependencyTokens } from "@dependencies/tokens";
import { createFakeDiscordGateway, createFakeLogger } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("UnhandledRejectionHandler", () => {
    async function createFixture() {
        const gateway = createFakeDiscordGateway();
        const logger = createFakeLogger();

        const container = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.discordGateway,
                    gateway,
                );
                child.registerInstance(dependencyTokens.logger, logger);
            },
        });

        return {
            handler: container.resolve(
                dependencyTokens.unhandledRejectionHandler,
            ),
            gateway,
            logger,
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    it("reports the reason through the gateway", async () => {
        await using fixture = await createFixture();
        const error = new Error("nobody caught this");

        fixture.handler.handleRejection(error);

        expect(fixture.gateway.reportError).toHaveBeenCalledExactlyOnceWith(
            error,
        );
        expect(fixture.logger.error).not.toHaveBeenCalled();
    });

    it("reports a reason that is not an Error as it is", async () => {
        await using fixture = await createFixture();

        fixture.handler.handleRejection("boom");

        expect(fixture.gateway.reportError).toHaveBeenCalledExactlyOnceWith(
            "boom",
        );
    });

    it("logs the reason and the reporting error when reporting throws", async () => {
        await using fixture = await createFixture();
        const reason = new Error("nobody caught this");
        const reportingError = new Error("report failed");

        fixture.gateway.reportError.mockImplementation(() => {
            throw reportingError;
        });

        expect(() => fixture.handler.handleRejection(reason)).not.toThrow();

        expect(fixture.logger.error).toHaveBeenCalledExactlyOnceWith(
            expect.any(String),
            reason,
            reportingError,
        );
    });

    it("never throws, even when the logger throws too", async () => {
        await using fixture = await createFixture();

        fixture.gateway.reportError.mockImplementation(() => {
            throw new Error("report failed");
        });
        fixture.logger.error.mockImplementation(() => {
            throw new Error("logger failed");
        });

        expect(() =>
            fixture.handler.handleRejection(new Error("x")),
        ).not.toThrow();
    });
});
