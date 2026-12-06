/**
 * How disposing ended.
 */
export enum DisposeOutcome {
    /**
     * All resources were disposed.
     */
    Disposed = "disposed",

    /**
     * Disposing rejected. The result carries the error.
     */
    Failed = "failed",

    /**
     * Disposing did not finish within the timeout. It keeps running in the background.
     */
    TimedOut = "timedOut",
}

/**
 * How `IResourceDisposer.disposeWithin` ended.
 */
export type DisposeResult =
    | { outcome: DisposeOutcome.Disposed }
    | { outcome: DisposeOutcome.Failed; error: unknown }
    | { outcome: DisposeOutcome.TimedOut };

/**
 * Disposes resources without waiting for them forever.
 */
export interface IResourceDisposer {
    /**
     * Disposes resources, giving up waiting after a timeout.
     *
     * It never rejects. If the timeout wins, disposing is not cancelled and
     * keeps running in the background.
     *
     * @param resourceDisposable The resources to dispose.
     * @param timeoutMs How long to wait for disposing, in milliseconds.
     * @returns How it ended: `disposed`, `failed` with the error that disposing rejected with, or `timedOut`.
     */
    disposeWithin(
        resourceDisposable: AsyncDisposable,
        timeoutMs: number,
    ): Promise<DisposeResult>;
}
