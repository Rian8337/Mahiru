import { Injectable } from "@dependencies/decorator";
import { registerDependencies } from "@dependencies/register";
import { dependencyTokens } from "@dependencies/tokens";
import { createTestContainer } from "@test/setup/createTestContainer";
import { container as rootContainer, type InjectionToken } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const classesKey = "classes";

describe("registerDependencies", () => {
    let originalClasses: unknown[];

    beforeEach(() => {
        originalClasses = Reflect.getMetadata(classesKey, globalThis) ?? [];
    });

    afterEach(() => {
        // Keeps classes declared by one test from leaking into the next.
        Reflect.defineMetadata(classesKey, originalClasses, globalThis);
    });

    it("registers every dependency token", async () => {
        await using container = await createTestContainer();

        const unregisteredNames = Object.entries<InjectionToken>(
            dependencyTokens,
        )
            .filter(([, token]) => !container.isRegistered(token, true))
            .map(([name]) => name);

        expect(unregisteredNames).toEqual([]);
    });

    it("registers instances by their token", async () => {
        const discordClient = {} as never;

        await using container = await createTestContainer({
            instances: { discordClient },
        });

        expect(container.resolve(dependencyTokens.discordClient)).toBe(
            discordClient,
        );
    });

    it("registers an injectable class under its token", () => {
        const token = Symbol.for("TestInjectable");

        @Injectable(token)
        class TestInjectable {}

        const child = rootContainer.createChildContainer();

        registerDependencies(child, {} as never);

        expect(child.resolve(token)).toBeInstanceOf(TestInjectable);
        expect(child.resolve(token)).toBe(child.resolve(token));
    });

    it("throws for an injectable without a registration token", () => {
        class BareClass {}

        const classes: unknown[] =
            Reflect.getMetadata(classesKey, globalThis) ?? [];

        Reflect.defineMetadata(classesKey, [...classes, BareClass], globalThis);

        const child = rootContainer.createChildContainer();

        expect(() => registerDependencies(child, {} as never)).toThrow(
            /no registration token/,
        );
    });
});
