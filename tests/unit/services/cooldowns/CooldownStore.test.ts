import { CooldownStore } from "@services/cooldowns/CooldownStore";
import { Scheduler } from "@services/scheduling/Scheduler";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("CooldownStore", () => {
    const key = "1:2:ping";

    let scheduler: Scheduler;
    let store: CooldownStore;

    beforeEach(() => {
        vi.useFakeTimers();

        scheduler = new Scheduler();
        store = new CooldownStore(scheduler);
    });

    afterEach(() => {
        scheduler[Symbol.dispose]();
        vi.useRealTimers();
    });

    it("expires a key after the given seconds", () => {
        store.activate(key, 5);

        expect(store.isActive(key)).toBe(true);

        vi.advanceTimersByTime(4999);
        expect(store.isActive(key)).toBe(true);

        vi.advanceTimersByTime(1);
        expect(store.isActive(key)).toBe(false);
    });

    it("ignores zero and negative durations", () => {
        store.activate(key, 0);
        store.activate("1:pong", -3);

        expect(store.isActive(key)).toBe(false);
        expect(store.isActive("1:pong")).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("replaces the old expiry when a key is activated again", () => {
        store.activate(key, 5);

        vi.advanceTimersByTime(3000);
        store.activate(key, 5);

        // The first expiry would have fired here.
        vi.advanceTimersByTime(2000);
        expect(store.isActive(key)).toBe(true);

        vi.advanceTimersByTime(3000);
        expect(store.isActive(key)).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("tracks keys independently", () => {
        store.activate(key, 1);
        store.activate("1:pong", 10);

        vi.advanceTimersByTime(1000);

        expect(store.isActive(key)).toBe(false);
        expect(store.isActive("1:pong")).toBe(true);
    });
});
