import { Scheduler } from "@services/scheduling/Scheduler";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Scheduler", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("runs the callback after the delay", () => {
        const scheduler = new Scheduler();
        const callback = vi.fn();

        scheduler.setTimeout(callback, 1000);

        vi.advanceTimersByTime(999);
        expect(callback).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        expect(callback).toHaveBeenCalledOnce();
    });

    it("disposing a handle cancels only its own timer", () => {
        const scheduler = new Scheduler();
        const cancelled = vi.fn();
        const kept = vi.fn();

        const handle = scheduler.setTimeout(cancelled, 1000);
        scheduler.setTimeout(kept, 1000);

        handle[Symbol.dispose]();
        vi.advanceTimersByTime(1000);

        expect(cancelled).not.toHaveBeenCalled();
        expect(kept).toHaveBeenCalledOnce();
    });

    it("scheduler dispose clears pending timers", () => {
        const scheduler = new Scheduler();
        const callback = vi.fn();

        scheduler.setTimeout(callback, 1000);
        scheduler.setTimeout(callback, 2000);

        scheduler[Symbol.dispose]();
        vi.advanceTimersByTime(5000);

        expect(callback).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });

    it("can be disposed more than once", () => {
        const scheduler = new Scheduler();

        scheduler[Symbol.dispose]();

        expect(() => scheduler[Symbol.dispose]()).not.toThrow();
    });

    it("forgets a timer once it has fired", () => {
        const scheduler = new Scheduler();
        const fired = vi.fn();
        const pending = vi.fn();

        const handle = scheduler.setTimeout(fired, 1000);
        scheduler.setTimeout(pending, 5000);

        vi.advanceTimersByTime(1000);
        expect(fired).toHaveBeenCalledOnce();

        // Disposing a fired handle should not affect the scheduler.
        expect(() => handle[Symbol.dispose]()).not.toThrow();

        const fresh = vi.fn();
        scheduler.setTimeout(fresh, 1000);
        vi.advanceTimersByTime(1000);
        expect(fresh).toHaveBeenCalledOnce();

        scheduler[Symbol.dispose]();
        vi.advanceTimersByTime(5000);

        expect(pending).not.toHaveBeenCalled();
        expect(fired).toHaveBeenCalledOnce();
    });

    it("schedules nothing after it has been disposed, and returns a harmless handle", () => {
        const scheduler = new Scheduler();
        const callback = vi.fn();

        scheduler[Symbol.dispose]();

        const handle = scheduler.setTimeout(callback, 1000);

        vi.advanceTimersByTime(1000);
        expect(callback).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
        expect(() => handle[Symbol.dispose]()).not.toThrow();
    });
});
