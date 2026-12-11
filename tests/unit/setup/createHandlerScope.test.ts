import { getContainer, useContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { createHandlerScope } from "@test/setup/createHandlerScope";
import { buildTestConfig } from "@test/setup/testConfig";
import { container as rootContainer } from "tsyringe";
import { afterEach, describe, expect, it } from "vitest";

describe("createHandlerScope", () => {
    afterEach(() => {
        useContainer(rootContainer);
    });

    it("makes its container the current one until disposed", async () => {
        const config = buildTestConfig(true);

        {
            await using scope = await createHandlerScope({
                instances: { config },
            });

            expect(getContainer()).toBe(scope.container);
            expect(getContainer().resolve(dependencyTokens.config)).toBe(
                config,
            );
        }

        expect(getContainer()).toBe(rootContainer);
    });

    it("restores the container when the block that uses it throws", async () => {
        const unregisteredToken = Symbol.for("UnregisteredForScopeTest");

        await expect(async () => {
            await using scope = await createHandlerScope();

            scope.container.resolve(unregisteredToken);
        }).rejects.toThrow("unregistered dependency token");

        expect(getContainer()).toBe(rootContainer);
    });

    it("restores the container that was current when it was created", async () => {
        const outer = await createHandlerScope();

        const inner = await createHandlerScope();

        expect(getContainer()).toBe(inner.container);

        await inner[Symbol.asyncDispose]();

        expect(getContainer()).toBe(outer.container);

        await outer[Symbol.asyncDispose]();
    });

    it("leaves the current container alone when building the container fails", async () => {
        await expect(
            createHandlerScope({
                overrides: () => {
                    throw new Error("override failed");
                },
            }),
        ).rejects.toThrow("override failed");

        expect(getContainer()).toBe(rootContainer);
    });
});
