import {
    DisposeOutcome,
    type DisposeResult,
    type IResourceDisposer,
} from "@core/startup/IResourceDisposer";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake resource disposer whose `disposeWithin` is a mock that does
 * not dispose anything.
 *
 * The default survives `mockReset`.
 *
 * @param result How the fake reports that disposing ended. Defaults to disposed.
 * @returns The fake disposer.
 */
export function createFakeResourceDisposer(
    result: DisposeResult = { outcome: DisposeOutcome.Disposed },
): Mocked<IResourceDisposer> {
    return { disposeWithin: vi.fn(async () => result) };
}
