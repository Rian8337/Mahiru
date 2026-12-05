import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IScheduler } from "./IScheduler";

/**
 * An `IScheduler` backed by Node's timers.
 */
@Injectable(dependencyTokens.scheduler)
export class Scheduler implements IScheduler {
    private readonly pendingTimers = new Set<NodeJS.Timeout>();
    private isDisposed = false;

    setTimeout(callback: () => void, ms: number): Disposable {
        if (this.isDisposed) {
            throw new Error("Cannot schedule on a disposed scheduler");
        }

        const timer = setTimeout(() => {
            this.pendingTimers.delete(timer);
            callback();
        }, ms);

        this.pendingTimers.add(timer);

        return {
            [Symbol.dispose]: () => {
                clearTimeout(timer);
                this.pendingTimers.delete(timer);
            },
        };
    }

    [Symbol.dispose]() {
        this.isDisposed = true;

        for (const timer of this.pendingTimers) {
            clearTimeout(timer);
        }

        this.pendingTimers.clear();
    }
}
