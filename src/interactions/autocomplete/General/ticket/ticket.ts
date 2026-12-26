import { AutocompleteInteractionHandler } from "@core/interactions/decorators";
import type { IAutocompleteInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import { dependencyTokens } from "@dependencies/tokens";
import type { ISupportTicketPresetRepository } from "@repositories/ISupportTicketPresetRepository";
import type { AutocompleteInteraction } from "discord.js";
import { inject } from "@dependencies/inject";

@AutocompleteInteractionHandler()
export class TicketAutocomplete implements IAutocompleteInteractionHandler {
    constructor(
        @inject(dependencyTokens.supportTicketPresetRepository)
        private readonly presetRepository: ISupportTicketPresetRepository,
    ) {}

    async run({
        interaction,
    }: InteractionHandlerContext<AutocompleteInteraction>): Promise<void> {
        const names = await this.presetRepository.searchNames(
            interaction.options.getFocused(),
        );

        await interaction.respond(names.map((name) => ({ name, value: name })));
    }
}
