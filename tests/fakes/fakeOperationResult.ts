import type { OperationResult } from "@structures/core/OperationResult";

/**
 * Creates the result of an operation that succeeded.
 *
 * @returns The result.
 */
export function createFakeSuccessResult(): OperationResult<true> {
    return {
        success: true,
        reason: undefined,
        isSuccessful(): this is OperationResult<true> {
            return true;
        },
        failed(): this is OperationResult<false> {
            return false;
        },
    };
}

/**
 * Creates the result of an operation that failed.
 *
 * @param reason The reason for the failure.
 * @returns The result.
 */
export function createFakeFailureResult(
    reason: string,
): OperationResult<false> {
    return {
        success: false,
        reason,
        isSuccessful(): this is OperationResult<true> {
            return false;
        },
        failed(): this is OperationResult<false> {
            return true;
        },
    };
}
