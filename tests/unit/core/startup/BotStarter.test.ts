import { Bot } from "@core/Bot";
import { UsageLogStep } from "@core/interactions/pipeline/steps/UsageLogStep";
import type { IEventLoader } from "@core/startup/IEventLoader";
import type { ILegacyStartup } from "@core/startup/ILegacyStartup";
import type { IInteractionLoader } from "@core/interactions/IInteractionLoader";
import { dependencyTokens } from "@dependencies/tokens";
import { createFakeLogger } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { testConfig } from "@test/setup/testConfig";
import type { DependencyContainer } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("BotStarter", () => {
    let events: string[];
    let bot: Bot;
    let resourceDisposableStack: AsyncDisposableStack;
    let logger: ReturnType<typeof createFakeLogger>;
    let interactionLoader: IInteractionLoader;
    let eventLoader: IEventLoader;
    let legacyStartup: ILegacyStartup;
    let container: Awaited<ReturnType<typeof createTestContainer>>;

    async function createContainer(
        overrides: (child: DependencyContainer) => void = () => undefined,
    ) {
        return createTestContainer({
            instances: { discordClient: bot, resourceDisposableStack },
            overrides: (child) => {
                child.registerInstance(dependencyTokens.logger, logger);

                child.registerInstance(
                    dependencyTokens.interactionLoader,
                    interactionLoader,
                );

                child.registerInstance(
                    dependencyTokens.eventLoader,
                    eventLoader,
                );

                child.registerInstance(
                    dependencyTokens.legacyStartup,
                    legacyStartup,
                );

                overrides(child);
            },
        });
    }

    beforeEach(async () => {
        events = [];
        bot = new Bot();
        resourceDisposableStack = new AsyncDisposableStack();
        logger = createFakeLogger();

        const record = (name: string) => async () => {
            events.push(name);
        };

        interactionLoader = { load: vi.fn(record("loadInteractions")) };
        eventLoader = { load: vi.fn(record("loadEvents")) };

        legacyStartup = {
            loadLocales: vi.fn(record("loadLocales")),
            loadAnniversaryTrivia: vi.fn(record("loadAnniversaryTrivia")),
            initUtilities: vi.fn(record("initUtilities")),
        };

        vi.spyOn(bot, "login").mockImplementation(async () => {
            events.push("login");

            return "token";
        });

        vi.spyOn(bot, "registerDeployCommands").mockImplementation(async () => {
            events.push("registerDeployCommands");
        });

        container = await createContainer();
    });

    afterEach(async () => {
        await resourceDisposableStack.disposeAsync();
        await container[Symbol.asyncDispose]();
        await bot.destroy();
    });

    it("runs the startup steps in order", async () => {
        await container.resolve(dependencyTokens.botStarter).start();

        expect(events).toEqual([
            "loadLocales",
            "loadAnniversaryTrivia",
            "loadInteractions",
            "loadEvents",
            "login",
            "initUtilities",
            "registerDeployCommands",
        ]);
    });

    it("logs in with the configured token", async () => {
        await container.resolve(dependencyTokens.botStarter).start();

        expect(bot.login).toHaveBeenCalledExactlyOnceWith(testConfig.botToken);
    });

    it("registers the deploy commands through the registry", async () => {
        await container.resolve(dependencyTokens.botStarter).start();

        expect(bot.registerDeployCommands).toHaveBeenCalledExactlyOnceWith(
            container.resolve(dependencyTokens.interactionRegistry),
            container.resolve(dependencyTokens.config),
        );
    });

    it("logs that the bot is up", async () => {
        await container.resolve(dependencyTokens.botStarter).start();

        expect(logger.success).toHaveBeenCalledWith(
            "Discord API connection established",
        );

        expect(logger.success).toHaveBeenLastCalledWith(
            "Mahiru Shiina is up and running",
        );
    });

    it("puts the scheduler on the resources, so disposing them clears it", async () => {
        await container.resolve(dependencyTokens.botStarter).start();

        const scheduler = container.resolve(dependencyTokens.scheduler);

        vi.useFakeTimers();

        try {
            const pending = vi.fn();
            scheduler.setTimeout(pending, 1);

            await resourceDisposableStack.disposeAsync();

            // The pending timer is cleared, and a new one is not scheduled.
            const late = vi.fn();
            scheduler.setTimeout(late, 1);

            vi.advanceTimersByTime(10);

            expect(pending).not.toHaveBeenCalled();
            expect(late).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });

    it("stops at the first step that fails", async () => {
        const error = new Error("invalid handlers");

        vi.mocked(interactionLoader.load).mockRejectedValue(error);

        await expect(
            container.resolve(dependencyTokens.botStarter).start(),
        ).rejects.toBe(error);

        expect(eventLoader.load).not.toHaveBeenCalled();
        expect(bot.login).not.toHaveBeenCalled();
        expect(legacyStartup.initUtilities).not.toHaveBeenCalled();
    });

    it("stops after a failed login", async () => {
        const error = new Error("invalid token");

        vi.mocked(bot.login).mockRejectedValue(error);

        await expect(
            container.resolve(dependencyTokens.botStarter).start(),
        ).rejects.toBe(error);

        expect(legacyStartup.initUtilities).not.toHaveBeenCalled();
        expect(bot.registerDeployCommands).not.toHaveBeenCalled();
    });

    it("does not log in when loading events fails", async () => {
        vi.mocked(eventLoader.load).mockRejectedValue(new Error("bad event"));

        await expect(
            container.resolve(dependencyTokens.botStarter).start(),
        ).rejects.toThrow("bad event");

        expect(bot.login).not.toHaveBeenCalled();
    });

    describe("when the pipeline steps are wrong", () => {
        it("fails to be created, before anything starts", async () => {
            await container[Symbol.asyncDispose]();

            container = await createContainer((child) => {
                child.registerSingleton(
                    dependencyTokens.interactionPipelineStep,
                    UsageLogStep,
                );
            });

            expect(() =>
                container.resolve(dependencyTokens.botStarter),
            ).toThrow("Duplicated: UsageLogStep");

            expect(legacyStartup.loadLocales).not.toHaveBeenCalled();
        });
    });
});
