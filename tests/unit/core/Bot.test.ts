import { Bot } from "@core/Bot";
import type { IInteractionLookup } from "@core/interactions/IInteractionRegistry";
import { useContainer } from "@dependencies/container";
import { createTestContainer } from "@test/setup/createTestContainer";
import { testConfig } from "@test/setup/testConfig";
import { createLegacyCommand } from "@test/unit/core/interactions/routers/handlerFactories";
import {
    ApplicationCommandType,
    type RESTPostAPIApplicationCommandsJSONBody,
} from "discord.js";
import { container } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Bot", () => {
    let bot: Bot;
    let testContainer: Awaited<ReturnType<typeof createTestContainer>>;

    beforeEach(async () => {
        testContainer = await createTestContainer();

        // `registerDeployCommands` reads the deploy command IDs from `Config`,
        // which resolves from the current container.
        useContainer(testContainer);

        bot = new Bot();
    });

    afterEach(async () => {
        useContainer(container);

        await testContainer[Symbol.asyncDispose]();
    });

    describe("[Symbol.asyncDispose]", () => {
        // discord.js provides the disposal, and the shutdown relies on it
        // destroying the client, so a change upstream must fail here.
        it("destroys the client", async () => {
            const destroy = vi.spyOn(bot, "destroy").mockResolvedValue();

            await bot[Symbol.asyncDispose]();

            expect(destroy).toHaveBeenCalledTimes(1);
        });
    });

    describe("registerDeployCommands", () => {
        const deployJson: RESTPostAPIApplicationCommandsJSONBody = {
            name: "deploy",
            description: "Deploys commands.",
        };

        function createRegistry(
            getApplicationCommandJSON: IInteractionLookup["getApplicationCommandJSON"],
        ): IInteractionLookup {
            return {
                resolve: vi.fn(),
                resolveAutocomplete: vi.fn(),
                getApplicationCommandJSON,
            };
        }

        function useApplication(registeredIds: readonly string[]) {
            const fetch = vi.fn(async (id: string) =>
                registeredIds.includes(id) ? { id } : undefined,
            );

            const create = vi.fn(async () => ({ id: "created-id" }));

            Object.defineProperty(bot, "application", {
                value: { commands: { fetch, create } },
            });

            return { fetch, create };
        }

        beforeEach(() => {
            bot.interactions.chatInput.set(
                "deploy",
                createLegacyCommand("deploy", {
                    description: "Legacy deploy.",
                }),
            );

            bot.interactions.chatInput.set(
                "undeploy",
                createLegacyCommand("undeploy", {
                    description: "Legacy undeploy.",
                }),
            );
        });

        it("registers the legacy definitions when no class-based handler defines them", async () => {
            const { create } = useApplication([]);
            const registry = createRegistry(vi.fn(() => undefined));

            await bot.registerDeployCommands(registry);

            expect(create).toHaveBeenCalledTimes(2);

            expect(create).toHaveBeenNthCalledWith(1, {
                name: "deploy",
                description: "Legacy deploy.",
                options: [],
            });

            expect(create).toHaveBeenNthCalledWith(2, {
                name: "undeploy",
                description: "Legacy undeploy.",
                options: [],
            });
        });

        it("registers the registry's definition when a class-based handler defines it", async () => {
            const { create } = useApplication([]);

            const getApplicationCommandJSON = vi.fn(
                (
                    name: string,
                ): RESTPostAPIApplicationCommandsJSONBody | undefined =>
                    name === "deploy" ? deployJson : undefined,
            );

            await bot.registerDeployCommands(
                createRegistry(getApplicationCommandJSON),
            );

            expect(getApplicationCommandJSON).toHaveBeenCalledWith(
                "deploy",
                ApplicationCommandType.ChatInput,
            );

            expect(create).toHaveBeenNthCalledWith(1, deployJson);

            expect(create).toHaveBeenNthCalledWith(2, {
                name: "undeploy",
                description: "Legacy undeploy.",
                options: [],
            });
        });

        it("registers nothing when both commands already exist", async () => {
            const { fetch, create } = useApplication([
                testConfig.deployCommandId,
                testConfig.undeployCommandId,
            ]);

            await bot.registerDeployCommands(
                createRegistry(vi.fn(() => undefined)),
            );

            expect(fetch).toHaveBeenCalledTimes(2);
            expect(create).not.toHaveBeenCalled();
        });

        it("registers both commands when forced", async () => {
            const { create } = useApplication([
                testConfig.deployCommandId,
                testConfig.undeployCommandId,
            ]);

            await bot.registerDeployCommands(
                createRegistry(vi.fn(() => undefined)),
                true,
            );

            expect(create).toHaveBeenCalledTimes(2);
        });
    });
});
