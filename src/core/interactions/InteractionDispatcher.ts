import type { IDiscordGateway } from "@discord/IDiscordGateway";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IConfigService } from "@services/config/IConfigService";
import type { II18nService } from "@services/i18n/II18nService";
import type { ILocaleService } from "@services/locale/ILocaleService";
import { CacheManager } from "@utils/managers/CacheManager";
import type { AutocompleteInteraction, BaseInteraction } from "discord.js";
import { inject, injectAll } from "@dependencies/inject";
import type { IInteractionDispatcher } from "./IInteractionDispatcher";
import type { IInteractionLookup } from "./IInteractionRegistry";
import { InteractionKind } from "./InteractionKind";
import type {
    InteractionPipelineContext,
    PipelineInteraction,
} from "./pipeline/InteractionPipelineContext";
import { PipelineStepResult } from "./pipeline/IPipelineStep";
import type { IPipelineStep } from "./pipeline/IPipelineStep";
import { pipelineStepOrder } from "./pipeline/pipelineStepOrder";
import { resolveCustomIdRoute } from "./routing";

/**
 * Routes every interaction to its handler through the pipeline steps.
 *
 * Handling an interaction never waits for another one, and nothing is queued
 * per user, so long-lived handlers such as collector flows do not block anyone.
 */
@Injectable(dependencyTokens.interactionDispatcher)
export class InteractionDispatcher implements IInteractionDispatcher {
    private readonly orderedSteps: readonly IPipelineStep[];

    /**
     * @param registry Finds the handler of an interaction.
     * @param steps The pipeline steps, in any order. There must be exactly one of each class in `pipelineStepOrder`.
     * @param config The bot's configuration.
     * @param localeService Finds the language to reply in.
     * @param i18n Creates the translator that the steps reply with.
     * @param gateway Receives the errors that occur.
     * @throws If `steps` is not exactly the classes in `pipelineStepOrder`.
     */
    constructor(
        @inject(dependencyTokens.interactionRegistry)
        private readonly registry: IInteractionLookup,
        @injectAll(dependencyTokens.interactionPipelineStep)
        steps: IPipelineStep[],
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
        @inject(dependencyTokens.localeService)
        private readonly localeService: ILocaleService,
        @inject(dependencyTokens.i18n)
        private readonly i18n: II18nService,
        @inject(dependencyTokens.discordGateway)
        private readonly gateway: IDiscordGateway,
    ) {
        this.orderedSteps = InteractionDispatcher.sortSteps(steps);
    }

    async dispatch(interaction: BaseInteraction) {
        try {
            await this.handle(interaction);
        } catch (e) {
            try {
                this.gateway.reportError(e);
            } catch {
                // The dispatcher is called from an event listener that nobody
                // awaits, and it has no other place to report to, so a failing
                // report is dropped rather than turned into an unhandled rejection.
            }
        }
    }

    // A missing, duplicated or unexpected step throws when the dispatcher is
    // constructed, which happens at startup because `BotStarter` depends on it.
    private static sortSteps(steps: readonly IPipelineStep[]): IPipelineStep[] {
        const sorted: IPipelineStep[] = [];
        const missing: string[] = [];
        const duplicated: string[] = [];

        for (const stepClass of pipelineStepOrder) {
            const matches = steps.filter(
                (step) => step.constructor === stepClass,
            );

            if (matches.length === 0) {
                missing.push(stepClass.name);
            } else if (matches.length > 1) {
                duplicated.push(stepClass.name);
            }

            sorted.push(...matches.slice(0, 1));
        }

        const unexpected = steps
            .filter(
                (step) =>
                    !pipelineStepOrder.some(
                        (stepClass) => step.constructor === stepClass,
                    ),
            )
            .map((step) => step.constructor.name);

        if (
            missing.length > 0 ||
            duplicated.length > 0 ||
            unexpected.length > 0
        ) {
            throw new Error(
                "The pipeline steps must be exactly those of pipelineStepOrder, one of each. " +
                    `Missing: ${missing.join(", ") || "none"}. ` +
                    `Duplicated: ${duplicated.join(", ") || "none"}. ` +
                    `Unexpected: ${unexpected.join(", ") || "none"}.`,
            );
        }

        return sorted;
    }

    // The order of the guards matters little here, since discord.js's guards
    // do not overlap: `isButton` is false for select menus. Any interaction
    // that matches none of them is ignored, as the legacy dispatchers did.
    private async handle(interaction: BaseInteraction) {
        if (interaction.isChatInputCommand()) {
            return this.runPipeline(interaction, InteractionKind.ChatInput);
        }

        if (interaction.isUserContextMenuCommand()) {
            return this.runPipeline(
                interaction,
                InteractionKind.UserContextMenu,
            );
        }

        if (interaction.isMessageContextMenuCommand()) {
            return this.runPipeline(
                interaction,
                InteractionKind.MessageContextMenu,
            );
        }

        if (interaction.isButton()) {
            // Buttons that collectors listen to are not the dispatcher's.
            if (
                CacheManager.exemptedButtonCustomIds.has(
                    resolveCustomIdRoute(interaction.customId),
                )
            ) {
                return;
            }

            return this.runPipeline(interaction, InteractionKind.Button);
        }

        if (interaction.isModalSubmit()) {
            return this.runPipeline(interaction, InteractionKind.ModalSubmit);
        }

        if (interaction.isAutocomplete()) {
            return this.answerAutocomplete(interaction);
        }
    }

    private async answerAutocomplete(interaction: AutocompleteInteraction) {
        const handler = this.registry.resolveAutocomplete(interaction);

        if (!handler) {
            await interaction.respond([]);

            return;
        }

        await handler({
            interaction,
            language: this.localeService.getLanguageForInteraction(interaction),
        });
    }

    private async runPipeline(
        interaction: PipelineInteraction,
        kind: InteractionKind,
    ) {
        const language =
            this.localeService.getLanguageForInteraction(interaction);

        const context: InteractionPipelineContext = {
            interaction,
            kind,
            target: this.registry.resolve(interaction),
            language,
            isOwner: this.config.botOwners.includes(interaction.user.id),
            translate: this.i18n.createTranslator(
                "interactionPipeline",
                language,
            ),
        };

        for (const step of this.orderedSteps) {
            if (!step.kinds.has(kind)) {
                continue;
            }

            if ((await step.execute(context)) === PipelineStepResult.Stop) {
                return;
            }
        }
    }
}
