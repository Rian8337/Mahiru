import { DisposeOutcome } from "@core/startup/IResourceDisposer";
import { ResourceDisposer } from "@core/startup/ResourceDisposer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("ResourceDisposer", () => {
    const disposer = new ResourceDisposer();

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("reports disposed and clears the timer after a clean dispose", async () => {
        const dispose = vi.fn(async () => undefined);

        const result = await disposer.disposeWithin(
            { [Symbol.asyncDispose]: dispose },
            1_000,
        );

        expect(result).toEqual({ outcome: DisposeOutcome.Disposed });
        expect(dispose).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("reports failed with the error and clears the timer when dispose rejects", async () => {
        const error = new Error("close failed");

        const result = await disposer.disposeWithin(
            { [Symbol.asyncDispose]: () => Promise.reject(error) },
            1_000,
        );

        expect(result).toEqual({ outcome: DisposeOutcome.Failed, error });
        expect(vi.getTimerCount()).toBe(0);
    });

    it("reports failed when dispose throws synchronously", async () => {
        const error = new Error("close failed");

        const result = await disposer.disposeWithin(
            {
                [Symbol.asyncDispose]: () => {
                    throw error;
                },
            },
            1_000,
        );

        expect(result).toEqual({ outcome: DisposeOutcome.Failed, error });
    });

    it("reports timedOut when dispose does not finish in time", async () => {
        const pending = disposer.disposeWithin(
            {
                [Symbol.asyncDispose]: () => new Promise<void>(() => undefined),
            },
            1_000,
        );

        await vi.advanceTimersByTimeAsync(999);

        const early = await Promise.race([pending, Promise.resolve("waiting")]);

        expect(early).toBe("waiting");

        await vi.advanceTimersByTimeAsync(1);

        await expect(pending).resolves.toEqual({
            outcome: DisposeOutcome.TimedOut,
        });
    });

    it("keeps the timeout result when dispose finishes late", async () => {
        let finishDispose: () => void = () => undefined;

        const pending = disposer.disposeWithin(
            {
                [Symbol.asyncDispose]: () =>
                    new Promise<void>((resolve) => {
                        finishDispose = resolve;
                    }),
            },
            1_000,
        );

        await vi.advanceTimersByTimeAsync(1_000);

        finishDispose();

        await expect(pending).resolves.toEqual({
            outcome: DisposeOutcome.TimedOut,
        });
    });
});
