import type { Bot } from "@core/Bot";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { ILogger } from "@services/logging/ILogger";
import { inject } from "@dependencies/inject";
import type { IEventLoader } from "./IEventLoader";
import { listEventUtilityNames } from "@core/listEventUtilityNames";
import { loadCommonJsModule } from "@core/loadCommonJsModule";
import type { Event } from "@structures/core/Event";
import type { EventUtil } from "@structures/core/EventUtil";
import { Collection } from "discord.js";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

@Injectable(dependencyTokens.eventLoader)
export class EventLoader implements IEventLoader {
    constructor(
        @inject(dependencyTokens.discordClient)
        private readonly client: Bot,
        @inject(dependencyTokens.logger)
        private readonly logger: ILogger,
    ) {}

    async load(eventsPath: string = join(__dirname, "..", "..", "events")) {
        this.logger.info("Loading events and event utilities");

        const events = await readdir(eventsPath);

        let i = 0;

        for (const event of events) {
            const file = loadCommonJsModule<Event>(
                join(eventsPath, event, event),
            );

            this.client.on(event, file.run.bind(null, this.client));

            const eventUtils = await listEventUtilityNames(
                join(eventsPath, event),
            );

            // An event without utilities is not listed among the toggleable ones.
            if (eventUtils.length > 0) {
                this.client.eventUtilities.set(event, new Collection());
            }

            ++i;

            let j = 0;

            for (const eventUtil of eventUtils) {
                this.logger.success(
                    "%d.%d. %s :: %s event utility loaded",
                    i,
                    ++j,
                    event,
                    eventUtil,
                );

                const eventUtility = loadCommonJsModule<EventUtil>(
                    join(eventsPath, event, "utils", eventUtil),
                );

                this.client.eventUtilities
                    .get(event)!
                    .set(eventUtil, eventUtility);
            }
        }
    }
}
