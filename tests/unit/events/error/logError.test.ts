import { useContainer } from "@dependencies/container";
import { run } from "@events/error/utils/logError";
import { createFakeErrorLogClient } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import consola from "consola";
import { container } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function useProductionContainer(): Promise<AsyncDisposable> {
    const child = await createTestContainer();

    useContainer(child);

    return child;
}

beforeEach(() => {
    vi.spyOn(consola, "error").mockImplementation(() => undefined);
});

afterEach(() => {
    useContainer(container);
    vi.restoreAllMocks();
});

describe("the error log utility", () => {
    it("sends the error with its stack to the error log channel", async () => {
        await using _container = await useProductionContainer();
        const { client, send } = createFakeErrorLogClient();
        const error = new Error("boom");

        await run(client, error);

        expect(send).toHaveBeenCalledExactlyOnceWith({
            content: expect.stringContaining("Error occurred: boom"),
            files: [expect.objectContaining({ name: "stack.txt" })],
        });
        expect(consola.error).toHaveBeenCalledExactlyOnceWith(error);
    });

    it("resolves and logs when fetching the channel rejects", async () => {
        await using _container = await useProductionContainer();
        const { client, fetchChannel } = createFakeErrorLogClient();
        const failure = new Error("missing access");

        fetchChannel.mockRejectedValue(failure);

        await expect(run(client, new Error("boom"))).resolves.toBeUndefined();

        expect(consola.error).toHaveBeenCalledWith(expect.any(String), failure);
    });

    it("resolves and logs when sending to the channel rejects", async () => {
        await using _container = await useProductionContainer();
        const { client, send } = createFakeErrorLogClient();
        const failure = new Error("missing permissions");

        send.mockRejectedValue(failure);

        await expect(run(client, new Error("boom"))).resolves.toBeUndefined();

        expect(consola.error).toHaveBeenCalledWith(expect.any(String), failure);
    });
});
