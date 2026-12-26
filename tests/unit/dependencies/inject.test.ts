import { inject, injectAll } from "@dependencies/inject";
import { createFakeMultiToken, createFakeSingleToken } from "@test/fakes";
import { injectable, container as rootContainer } from "tsyringe";
import { describe, expect, it } from "vitest";

describe("inject", () => {
    it("resolves a single and a multi dependency", () => {
        const single = createFakeSingleToken<{ name: string }>("Single");
        const multi = createFakeMultiToken<{ name: string }>("Multi");

        @injectable()
        class Consumer {
            constructor(
                @inject(single) readonly one: { name: string },
                @injectAll(multi) readonly many: { name: string }[],
            ) {}
        }

        const child = rootContainer.createChildContainer();
        const instance = { name: "single" };

        child.registerInstance(single, instance);
        child.registerInstance(multi, { name: "first" });
        child.registerInstance(multi, { name: "second" });

        const consumer = child.resolve(Consumer);

        expect(consumer.one).toBe(instance);
        expect(consumer.many).toEqual([{ name: "first" }, { name: "second" }]);
    });
});
