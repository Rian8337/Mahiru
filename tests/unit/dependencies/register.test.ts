import { ResourceDisposer } from "@core/startup/ResourceDisposer";
import {
    Injectable,
    injectableClassesKey,
    MultiInjectable,
} from "@dependencies/decorator";
import { registerDependencies } from "@dependencies/register";
import { dependencyTokens } from "@dependencies/tokens";
import { CommandSettingsStore } from "@services/commands/CommandSettingsStore";
import { createFakeMultiToken, createFakeSingleToken } from "@test/fakes";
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
        const token = createFakeSingleToken<TestInjectable>("TestInjectable");

        @Injectable(token)
        class TestInjectable {}

        const child = rootContainer.createChildContainer();

        registerDependencies(child, {} as never);

        expect(child.resolve(token)).toBeInstanceOf(TestInjectable);
        expect(child.resolve(token)).toBe(child.resolve(token));
    });

    it("throws for two classes under one single token", async () => {
        const token = createFakeSingleToken<object>("Shared");

        @Injectable(token)
        class First {}

        @Injectable(token)
        class Second {}

        await expect(createTestContainer()).rejects.toThrow(
            `Classes ${First.name} and ${Second.name}`,
        );
    });

    it("throws for a class under the token of a runtime instance", async () => {
        @Injectable(dependencyTokens.resourceDisposer)
        class Replacement extends ResourceDisposer {}

        await expect(createTestContainer()).rejects.toThrow(
            `Class ${Replacement.name} is registered under Symbol(ResourceDisposer), which registerDependencies already fills`,
        );
    });

    it("throws for a class under the token of the legacy settings state", async () => {
        @Injectable(dependencyTokens.legacyCommandSettingsState)
        class Replacement extends CommandSettingsStore {}

        await expect(createTestContainer()).rejects.toThrow(
            `Class ${Replacement.name} is registered under Symbol(LegacyCommandSettingsState)`,
        );
    });

    it("registers two classes under one multi token", async () => {
        const token = createFakeMultiToken<object>("Many");

        @MultiInjectable(token)
        class First {}

        @MultiInjectable(token)
        class Second {}

        await using container = await createTestContainer();

        expect(container.resolveAll(token)).toEqual([
            expect.any(First),
            expect.any(Second),
        ]);

        // The duplicate check starts over with each registration.
        await expect(createTestContainer()).resolves.toBeDefined();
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
