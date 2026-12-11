import {
    DisposeOutcome,
    type DisposeResult,
    type IResourceDisposer,
} from "./IResourceDisposer";

// This class is not registered by `Injectable`. The bootstrap creates it
// before the container exists, because a failed start has to dispose resources
// even if registration never happened, and registers that same instance.
export class ResourceDisposer implements IResourceDisposer {
    disposeWithin(
        resourceDisposable: AsyncDisposable,
        timeoutMs: number,
    ): Promise<DisposeResult> {
        return new Promise((resolve) => {
            // A promise settles once, so whichever of the timeout and the
            // dispose finishes second is ignored.
            const timer = setTimeout(
                () => resolve({ outcome: DisposeOutcome.TimedOut }),
                timeoutMs,
            );

            // The timer is cleared as soon as disposing settles, so that it
            // does not keep the process alive.
            const settle = (result: DisposeResult) => {
                clearTimeout(timer);
                resolve(result);
            };

            // Every failure is caught inside, so this never rejects.
            void (async () => {
                try {
                    await resourceDisposable[Symbol.asyncDispose]();
                } catch (error) {
                    settle({ outcome: DisposeOutcome.Failed, error });

                    return;
                }

                settle({ outcome: DisposeOutcome.Disposed });
            })();
        });
    }
}
