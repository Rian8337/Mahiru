import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IScheduler } from "@services/scheduling/IScheduler";
import type {
    ChannelCooldownKey,
    GlobalCooldownKey,
} from "@services/cooldowns/CooldownKey";
import { inject } from "@dependencies/inject";
import type { ICooldownStore } from "./ICooldownStore";

/**
 * An `ICooldownStore` that expires keys through an `IScheduler`.
 */
@Injectable(dependencyTokens.cooldownStore)
export class CooldownStore implements ICooldownStore {
    private readonly expiries = new Map<
        ChannelCooldownKey | GlobalCooldownKey,
        Disposable
    >();

    constructor(
        @inject(dependencyTokens.scheduler)
        private readonly scheduler: IScheduler,
    ) {}

    isActive(key: ChannelCooldownKey | GlobalCooldownKey): boolean {
        return this.expiries.has(key);
    }

    activate(key: ChannelCooldownKey | GlobalCooldownKey, seconds: number) {
        if (seconds <= 0) {
            return;
        }

        this.expiries.get(key)?.[Symbol.dispose]();

        this.expiries.set(
            key,
            this.scheduler.setTimeout(() => {
                this.expiries.delete(key);
            }, seconds * 1000),
        );
    }
}
