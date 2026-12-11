/**
 * Reports promise rejections that nothing handled.
 */
export interface IUnhandledRejectionHandler {
    /**
     * Reports a promise rejection that nothing handled, so the process keeps
     * running. This never throws.
     *
     * @param reason The value the promise was rejected with.
     */
    handleRejection(reason: unknown): void;
}
