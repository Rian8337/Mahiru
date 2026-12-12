import { useContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import type { IMessageFormatter } from "@discord/IMessageFormatter";
import { MessageFormatter } from "@discord/MessageFormatter";
import { createTestContainer } from "@test/setup/createTestContainer";
import { buildTestConfig } from "@test/setup/testConfig";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { container } from "tsyringe";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("MessageCreator", () => {
    afterEach(() => {
        useContainer(container);
    });

    it("delegates to the formatter of the current container", async () => {
        const formatter: IMessageFormatter = {
            formatAccept: vi.fn(() => "accepted"),
            formatReject: vi.fn(() => "rejected"),
            formatWarn: vi.fn(() => "warned"),
        };

        await using testContainer = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.messageFormatter,
                    formatter,
                );
            },
        });

        useContainer(testContainer);

        expect(MessageCreator.createAccept("%s ok", "x")).toBe("accepted");
        expect(MessageCreator.createReject("%s no", "x")).toBe("rejected");
        expect(MessageCreator.createWarn("%s hm", "x")).toBe("warned");

        expect(formatter.formatAccept).toHaveBeenCalledExactlyOnceWith(
            "%s ok",
            "x",
        );
        expect(formatter.formatReject).toHaveBeenCalledExactlyOnceWith(
            "%s no",
            "x",
        );
        expect(formatter.formatWarn).toHaveBeenCalledExactlyOnceWith(
            "%s hm",
            "x",
        );
    });

    it.each([false, true])(
        "formats like the real formatter when isDebug is %s",
        async (isDebug) => {
            const config = buildTestConfig(isDebug);
            const formatter = new MessageFormatter(config);

            await using testContainer = await createTestContainer({
                instances: { config },
            });

            useContainer(testContainer);

            expect(MessageCreator.createAccept("%s ok", "x")).toBe(
                formatter.formatAccept("%s ok", "x"),
            );
            expect(MessageCreator.createReject("%s no", "x")).toBe(
                formatter.formatReject("%s no", "x"),
            );
            expect(MessageCreator.createWarn("%s hm", "x")).toBe(
                formatter.formatWarn("%s hm", "x"),
            );
        },
    );
});
