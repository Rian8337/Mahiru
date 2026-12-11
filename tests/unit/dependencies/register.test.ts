import { Injectable, injectableClassesKey } from "@dependencies/decorator";
import { registerDependencies } from "@dependencies/register";
import { dependencyTokens } from "@dependencies/tokens";
import { createTestContainer } from "@test/setup/createTestContainer";
import { container as rootContainer, type InjectionToken } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("registerDependencies", () => {
    let originalClasses: unknown[];

    beforeEach(() => {
        originalClasses =
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];
    });

    afterEach(() => {
        // Keeps classes declared by one test from leaking into the next.
        Reflect.defineMetadata(
            injectableClassesKey,
            originalClasses,
            globalThis,
        );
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

    it("resolves the cooldown store with its scheduler on a fresh container", async () => {
        await using container = await createTestContainer();

        const store = container.resolve(dependencyTokens.cooldownStore);
        const scheduler = container.resolve(dependencyTokens.scheduler);

        try {
            expect(store.isActive("1:ping")).toBe(false);
            expect(container.resolve(dependencyTokens.scheduler)).toBe(
                scheduler,
            );
        } finally {
            scheduler[Symbol.dispose]();
        }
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

    it("registers the container that it registers into", async () => {
        await using container = await createTestContainer();

        expect(container.resolve(dependencyTokens.dependencyContainer)).toBe(
            container,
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
            Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];

        Reflect.defineMetadata(
            injectableClassesKey,
            [...classes, BareClass],
            globalThis,
        );

        const child = rootContainer.createChildContainer();

        expect(() => registerDependencies(child, {} as never)).toThrow(
            /no registration token/,
        );
    });
});
