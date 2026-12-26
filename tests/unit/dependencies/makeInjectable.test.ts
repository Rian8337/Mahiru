import { ButtonInteractionHandler } from "@core/interactions/decorators";
import { Injectable, injectableClassesKey } from "@dependencies/decorator";
import { makeInjectable } from "@dependencies/makeInjectable";
import { inject, injectAll } from "@dependencies/inject";
import { createFakeMultiToken, createFakeSingleToken } from "@test/fakes";
import { describe, expect, it } from "vitest";

describe("makeInjectable", () => {
    const single = createFakeSingleToken<string>("Single");
    const multi = createFakeMultiToken<string>("Multi");

    it("accepts a class without constructor parameters", () => {
        class Sample {}

        expect(() => makeInjectable(Sample)).not.toThrow();
    });

    it("accepts a class whose parameters are all injected", () => {
        class Sample {
            constructor(
                @inject(single) readonly one: string,
                @injectAll(multi) readonly many: string[],
            ) {}
        }

        expect(() => makeInjectable(Sample)).not.toThrow();
    });

    it("throws for a first parameter that is not injected", () => {
        class Sample {
            constructor(
                readonly missing: string,
                @inject(single) readonly one: string,
            ) {}
        }

        expect(() => makeInjectable(Sample)).toThrow(
            "Parameter 1 of Sample has no @inject or @injectAll",
        );
    });

    it("throws for a last parameter that is not injected", () => {
        class Sample {
            constructor(
                @inject(single) readonly one: string,
                readonly missing: string,
            ) {}
        }

        expect(() => makeInjectable(Sample)).toThrow(
            "Parameter 2 of Sample has no @inject or @injectAll",
        );
    });

    it("throws when no parameter is injected", () => {
        class Sample {
            constructor(readonly missing: string) {}
        }

        expect(() => makeInjectable(Sample)).toThrow(
            "Parameter 1 of Sample has no @inject or @injectAll",
        );
    });

    it("throws for a parameter with a default value before an injected one", () => {
        class Sample {
            constructor(
                readonly missing = "default",
                @inject(single) readonly one: string,
            ) {}
        }

        expect(() => makeInjectable(Sample)).toThrow(
            "Parameter 1 of Sample has no @inject or @injectAll",
        );
    });

    it("accepts a last parameter with a default value", () => {
        class Sample {
            constructor(
                @inject(single) readonly one: string,
                readonly optional = "default",
            ) {}
        }

        expect(() => makeInjectable(Sample)).not.toThrow();
    });

    it("checks registered classes before listing them", () => {
        class Sample {
            constructor(readonly missing: string) {}
        }

        expect(() =>
            Injectable(createFakeSingleToken<Sample>("Sample"))(Sample),
        ).toThrow("Parameter 1 of Sample has no @inject or @injectAll");

        expect(
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [],
        ).not.toContain(Sample);
    });

    it("checks interaction handlers", () => {
        class Sample {
            constructor(
                @inject(single) readonly one: string,
                readonly missing: string,
            ) {}
        }

        expect(() => ButtonInteractionHandler()(Sample)).toThrow(
            "Parameter 2 of Sample has no @inject or @injectAll",
        );
    });
});
