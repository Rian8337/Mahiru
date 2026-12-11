/**
 * Runs callbacks after a delay and cancels the ones still pending when disposed.
 */
export interface IScheduler extends Disposable {
    /**
     * Runs a callback once after a delay.
     *
     * Once the scheduler has been disposed, the callback never runs, and the
     * returned handle does nothing.
     *
     * @param callback The callback to run.
     * @param ms The delay, in milliseconds.
     * @returns A handle that cancels the callback when disposed, which is safe to do after the callback has run.
     */
    setTimeout(callback: () => void, ms: number): Disposable;
}
