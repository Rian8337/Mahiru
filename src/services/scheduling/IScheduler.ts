/**
 * Runs callbacks after a delay and cancels the ones still pending when disposed.
 */
export interface IScheduler extends Disposable {
    /**
     * Runs a callback once after a delay.
     *
     * @param callback The callback to run.
     * @param ms The delay, in milliseconds.
     * @returns A handle that cancels the callback when disposed, which is safe to do after the callback has run.
     * @throws If the scheduler has been disposed.
     */
    setTimeout(callback: () => void, ms: number): Disposable;
}
