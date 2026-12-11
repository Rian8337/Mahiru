import { dependencyTokens } from "@dependencies/tokens";
import { MessageFormatter } from "@discord/MessageFormatter";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { createTestContainer } from "@test/setup/createTestContainer";
import { buildTestConfig } from "@test/setup/testConfig";
import { MessageCreator } from "@utils/creators/MessageCreator";
import { describe, expect, it } from "vitest";

const productionEmojis = {
    accept: "1300047299548024942",
    reject: "1300047123554762772",
    warn: "1300047227116585020",
};

const debugEmojis = {
    accept: "1300058883364225104",
    reject: "1300058912279761011",
    warn: "1300058934811295846",
};

describe("MessageFormatter", () => {
    it.each([
        ["production", false, productionEmojis],
        ["debug", true, debugEmojis],
    ] as const)("uses the %s emojis", (_, isDebug, emojis) => {
        const formatter = new MessageFormatter(buildTestConfig(isDebug));

        expect(formatter.formatAccept("Done")).toBe(
            `<:emoji:${emojis.accept}> **| Done**`,
        );
        expect(formatter.formatReject("Nope")).toBe(
            `<:emoji:${emojis.reject}> **| Nope**`,
        );
        expect(formatter.formatWarn("Careful")).toBe(
            `<:emoji:${emojis.warn}> **| Careful**`,
        );
    });

    it("substitutes arguments like StringHelper.formatString", () => {
        const formatter = new MessageFormatter(buildTestConfig());

        expect(formatter.formatAccept("%s gave %s coins", "A", "5")).toBe(
            `<:emoji:${productionEmojis.accept}> **| A gave 5 coins**`,
        );
        expect(formatter.formatReject("%s is missing", "B")).toBe(
            `<:emoji:${productionEmojis.reject}> **| B is missing**`,
        );
        expect(formatter.formatWarn("%s and %s", "C", "D")).toBe(
            `<:emoji:${productionEmojis.warn}> **| C and D**`,
        );
    });

    it("throws when the arguments do not match the placeholders", () => {
        const formatter = new MessageFormatter(buildTestConfig());

        expect(() => formatter.formatAccept("%s")).toThrow(
            "Amount of replacements",
        );
    });

    it("reads the debug flag when formatting, not when constructed", () => {
        const config = buildTestConfig(false);
        const formatter = new MessageFormatter(config);

        expect(formatter.formatAccept("Done")).toContain(
            productionEmojis.accept,
        );

        Reflect.set(config, "isDebug", true);

        expect(formatter.formatAccept("Done")).toContain(debugEmojis.accept);
    });

    it("is resolved from the container by the messageFormatter token", async () => {
        await using container = await createTestContainer({
            instances: { config: buildTestConfig(true) },
        });

        expect(
            container
                .resolve(dependencyTokens.messageFormatter)
                .formatReject("Nope"),
        ).toBe(`<:emoji:${debugEmojis.reject}> **| Nope**`);
    });

    // The legacy creator reads the config through the current container.
    it.each([false, true])(
        "matches MessageCreator when isDebug is %s",
        async (isDebug) => {
            const config = buildTestConfig(isDebug);
            await using _scope = await createHandlerScope({
                instances: { config },
            });
            const formatter = new MessageFormatter(config);

            expect(formatter.formatAccept("%s ok", "x")).toBe(
                MessageCreator.createAccept("%s ok", "x"),
            );
            expect(formatter.formatReject("%s no", "x")).toBe(
                MessageCreator.createReject("%s no", "x"),
            );
            expect(formatter.formatWarn("%s hm", "x")).toBe(
                MessageCreator.createWarn("%s hm", "x"),
            );
        },
    );
});
