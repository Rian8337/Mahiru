import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { injectAll } from "@dependencies/inject";
import type { ITicketPresetProcessor } from "./ITicketPresetProcessor";
import type { ITicketPresetProcessorRegistry } from "./ITicketPresetProcessorRegistry";

/**
 * A registry of every registered ticket preset processor.
 */
@Injectable(dependencyTokens.ticketPresetProcessorRegistry)
export class TicketPresetProcessorRegistry implements ITicketPresetProcessorRegistry {
    constructor(
        @injectAll(dependencyTokens.ticketPresetProcessor)
        private readonly processors: ITicketPresetProcessor[],
    ) {}

    getProcessor(presetId: number): ITicketPresetProcessor {
        const processor = this.processors.find(
            (candidate) => candidate.presetId === presetId,
        );

        if (!processor) {
            throw new Error(
                "Unable to determine a processor for this ticket preset.",
            );
        }

        return processor;
    }
}
