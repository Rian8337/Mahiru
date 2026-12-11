import {
    DisposeOutcome,
    type DisposeResult,
} from "@core/startup/IResourceDisposer";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeLogger, createFakeResourceDisposer } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it, vi } from "vitest";

describe("ShutdownHandler", () => {
    const resourceDisposableStack = new AsyncDisposableStack();

    async function createHandler(
        result: DisposeResult | Promise<DisposeResult>,
        shutdownTimeoutMs = 10_000,
    ) {
        const disposer = createFakeResourceDisposer();

        disposer.disposeWithin.mockImplementation(() =>
            Promise.resolve(result),
        );

        return createHandlerFor(disposer, shutdownTimeoutMs);
    }

    async function createHandlerFor(
        disposer: ReturnType<typeof createFakeResourceDisposer>,
        shutdownTimeoutMs = 10_000,
    ) {
        const exit = vi.fn<(code: number) => void>();
        const logger = createFakeLogger();

        const container = await createTestContainer({
            instances: {
                resourceDisposableStack,
                resourceDisposer: disposer,
                processExit: exit,
                shutdownTimeoutMs,
            },
            overrides: (child) => {
                child.registerInstance(dependencyTokens.logger, logger);
            },
        });

        return {
            handler: container.resolve(dependencyTokens.shutdownHandler),
            disposer,
            exit,
            logger,
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    it("disposes resources and exits 0", async () => {
        await using fixture = await createHandler({
            outcome: DisposeOutcome.Disposed,
        });

        fixture.handler.handleSignal("SIGINT");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.disposer.disposeWithin).toHaveBeenCalledExactlyOnceWith(
            resourceDisposableStack,
            10_000,
        );

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(0);
    });

    it("logs the signal and the end of the shutdown", async () => {
        await using fixture = await createHandler({
            outcome: DisposeOutcome.Disposed,
        });

        fixture.handler.handleSignal("SIGTERM");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.logger.info).toHaveBeenCalledWith(
            "Received %s, shutting down",
            "SIGTERM",
        );

        expect(fixture.logger.success).toHaveBeenCalledWith(
            "Shutdown complete",
        );
    });

    it("ignores a second signal while shutting down", async () => {
        let finishDispose: (result: DisposeResult) => void = () => undefined;

        await using fixture = await createHandler(
            new Promise<DisposeResult>((resolve) => {
                finishDispose = resolve;
            }),
        );

        fixture.handler.handleSignal("SIGINT");
        fixture.handler.handleSignal("SIGTERM");

        expect(fixture.disposer.disposeWithin).toHaveBeenCalledTimes(1);

        finishDispose({ outcome: DisposeOutcome.Disposed });

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(0);
    });

    it("exits 1 and logs it when disposing times out", async () => {
        await using fixture = await createHandler(
            { outcome: DisposeOutcome.TimedOut },
            50,
        );

        fixture.handler.handleSignal("SIGTERM");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.disposer.disposeWithin).toHaveBeenCalledExactlyOnceWith(
            resourceDisposableStack,
            50,
        );

        expect(fixture.logger.error).toHaveBeenCalledWith(
            "Shutdown did not finish within %d ms",
            50,
        );

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it("logs the error and exits 1 when disposing fails", async () => {
        const error = new Error("close failed");

        await using fixture = await createHandler({
            outcome: DisposeOutcome.Failed,
            error,
        });

        fixture.handler.handleSignal("SIGINT");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.logger.error).toHaveBeenCalledWith(
            "Failed to dispose resources",
            error,
        );

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it("logs the error and exits 1 when the disposer itself rejects", async () => {
        const error = new Error("disposer broke");
        const disposer = createFakeResourceDisposer();
        disposer.disposeWithin.mockRejectedValue(error);

        await using fixture = await createHandlerFor(disposer);

        fixture.handler.handleSignal("SIGINT");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.logger.error).toHaveBeenCalledWith(
            "Shutdown failed unexpectedly",
            error,
        );

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it("exits 1 when the result is not one it knows", async () => {
        await using fixture = await createHandler(
            // @ts-expect-error The test feeds an outcome the type does not allow.
            { outcome: "somethingElse" },
        );

        fixture.handler.handleSignal("SIGINT");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it("still exits 1 when logging the failure throws", async () => {
        const disposer = createFakeResourceDisposer();
        disposer.disposeWithin.mockRejectedValue(new Error("disposer broke"));

        await using fixture = await createHandlerFor(disposer);
        fixture.logger.error.mockImplementation(() => {
            throw new Error("logger broke");
        });

        fixture.handler.handleSignal("SIGINT");

        await vi.waitFor(() => expect(fixture.exit).toHaveBeenCalled());

        expect(fixture.exit).toHaveBeenCalledExactlyOnceWith(1);
    });
});
