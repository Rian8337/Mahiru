import { AutocompleteInteractionHandler } from "@core/interactions/decorators";
import type { IAutocompleteInteractionHandler } from "@core/interactions/handlers";
import type { InteractionHandlerContext } from "@core/interactions/InteractionHandlerContext";
import type { AutocompleteInteraction } from "discord.js";

@AutocompleteInteractionHandler()
export class BoosterAutocomplete implements IAutocompleteInteractionHandler {
    async run({
        interaction,
    }: InteractionHandlerContext<AutocompleteInteraction>): Promise<void> {
        if (!interaction.inCachedGuild()) {
            return;
        }

        const focused = interaction.options.getFocused(true);

        if (focused.name === "emoji") {
            await interaction.respond(
                interaction.guild.emojis.cache
                    .filter((emoji) =>
                        emoji.name
                            ?.toLowerCase()
                            .includes(focused.value.toLowerCase()),
                    )
                    .map((emoji) => ({
                        name: emoji.name,
                        value: emoji.id,
                    }))
                    .slice(0, 25),
            );
        }
    }
}
