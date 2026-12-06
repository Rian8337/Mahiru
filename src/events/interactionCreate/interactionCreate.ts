import { getContainer } from "@dependencies/container";
import { dependencyTokens } from "@dependencies/tokens";
import { Event } from "@structures/core/Event";
import { BaseInteraction } from "discord.js";

export const run: Event["run"] = async (_, interaction: BaseInteraction) => {
    // The dispatcher is not awaited, so one interaction never waits for another:
    // handlers such as collector flows can run for minutes. It never rejects, so
    // nothing is left unhandled.
    void getContainer()
        .resolve(dependencyTokens.interactionDispatcher)
        .dispatch(interaction);
};
