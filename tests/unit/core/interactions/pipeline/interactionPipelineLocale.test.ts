import { Constants } from "@core/Constants";
import { resources } from "@locales/resources";
import type { Language } from "@localization/base/Language";
import { ConstantsLocalization } from "@localization/core/constants/ConstantsLocalization";
import { RunButtonLocalization } from "@localization/events/interactionCreate/runButton/RunButtonLocalization";
import { RunCommandLocalization } from "@localization/events/interactionCreate/runCommand/RunCommandLocalization";
import { RunContextMenuLocalization } from "@localization/events/interactionCreate/runContextMenu/RunContextMenuLocalization";
import { RunModalSubmitLocalization } from "@localization/events/interactionCreate/runModalSubmit/RunModalSubmitLocalization";
import { I18nService } from "@services/i18n/I18nService";
import { StringHelper } from "@utils/helpers/StringHelper";
import { describe, expect, it } from "vitest";

const languages: readonly Language[] = ["en", "kr", "id", "es"];

type SharedKey =
    | "debugModeActive"
    | "commandNotFound"
    | "maintenanceMode"
    | "commandExecutionFailed";

interface LegacyTexts {
    getShared(key: SharedKey): string;

    // Modal submissions have no cooldown, so their localization has no such text.
    getCommandInCooldown(): string | undefined;
}

// The legacy localizations of the four dispatchers, which carried the same texts.
const legacyLocalizations: readonly (readonly [
    name: string,
    create: (language: Language) => LegacyTexts,
])[] = [
    [
        "runCommand",
        (language) => {
            const legacy = new RunCommandLocalization(language);

            return {
                getShared: (key) => legacy.getTranslation(key),
                getCommandInCooldown: () =>
                    legacy.getTranslation("commandInCooldown"),
            };
        },
    ],
    [
        "runButton",
        (language) => {
            const legacy = new RunButtonLocalization(language);

            return {
                getShared: (key) => legacy.getTranslation(key),
                getCommandInCooldown: () =>
                    legacy.getTranslation("commandInCooldown"),
            };
        },
    ],
    [
        "runContextMenu",
        (language) => {
            const legacy = new RunContextMenuLocalization(language);

            return {
                getShared: (key) => legacy.getTranslation(key),
                getCommandInCooldown: () =>
                    legacy.getTranslation("commandInCooldown"),
            };
        },
    ],
    [
        "runModalSubmit",
        (language) => {
            const legacy = new RunModalSubmitLocalization(language);

            return {
                getShared: (key) => legacy.getTranslation(key),
                getCommandInCooldown: () => undefined,
            };
        },
    ],
];

// Special characters that i18next could treat as syntax or as replacement patterns.
const awkwardValue = "$& $1 {{reason}} $t(x) <b>&amp;</b> `tick` 100%";

describe("the interactionPipeline namespace", () => {
    const i18n = new I18nService();

    it("has the same keys in every language", () => {
        const keys = Object.keys(resources.en.interactionPipeline).sort();

        expect(keys).toEqual([
            "commandExecutionFailed",
            "commandInCooldown",
            "commandNotFound",
            "debugModeActive",
            "maintenanceMode",
            "noPermissionToExecuteCommand",
            "requiredPermissions",
        ]);

        for (const language of languages) {
            expect(
                Object.keys(resources[language].interactionPipeline).sort(),
            ).toEqual(keys);
        }
    });

    describe.each(languages)("in %s", (language) => {
        describe.each(legacyLocalizations)("against %s", (_, create) => {
            const legacy = create(language);

            it.each([
                "debugModeActive",
                "commandNotFound",
                "commandExecutionFailed",
            ] as const)("keeps %s verbatim", (key) => {
                expect(
                    i18n.translate(language, `interactionPipeline:${key}`),
                ).toBe(legacy.getShared(key));
            });

            it("keeps commandInCooldown verbatim where legacy had it", () => {
                const legacyText = legacy.getCommandInCooldown();

                if (legacyText === undefined) {
                    return;
                }

                expect(
                    i18n.translate(
                        language,
                        "interactionPipeline:commandInCooldown",
                    ),
                ).toBe(legacyText);
            });

            it("keeps maintenanceMode verbatim, with the reason interpolated", () => {
                expect(
                    i18n.translate(
                        language,
                        "interactionPipeline:maintenanceMode",
                        { reason: awkwardValue },
                    ),
                ).toBe(
                    StringHelper.formatString(
                        legacy.getShared("maintenanceMode"),
                        awkwardValue,
                    ),
                );
            });
        });

        it("keeps requiredPermissions verbatim, with the permissions interpolated", () => {
            const legacy = new RunCommandLocalization(language);

            expect(
                i18n.translate(
                    language,
                    "interactionPipeline:requiredPermissions",
                    {
                        permissions: awkwardValue,
                    },
                ),
            ).toBe(
                StringHelper.formatString(
                    legacy.getTranslation("requiredPermissions"),
                    awkwardValue,
                ),
            );
        });

        it("keeps noPermissionToExecuteCommand verbatim", () => {
            expect(
                i18n.translate(
                    language,
                    "interactionPipeline:noPermissionToExecuteCommand",
                ),
            ).toBe(
                new ConstantsLocalization(language).getTranslation(
                    Constants.noPermissionReject,
                ),
            );
        });
    });

    it("has no leftover %s placeholders", () => {
        for (const language of languages) {
            for (const text of Object.values(
                resources[language].interactionPipeline,
            )) {
                expect(text).not.toContain("%s");
            }
        }
    });

    // The legacy Run* localizations have no Indonesian translation and fall back
    // to English, so Indonesian users saw the English text.
    it("keeps Indonesian on the English text where legacy had no translation", () => {
        const { en, id } = resources;

        expect(id.interactionPipeline.debugModeActive).toBe(
            en.interactionPipeline.debugModeActive,
        );
        expect(id.interactionPipeline.requiredPermissions).toBe(
            en.interactionPipeline.requiredPermissions,
        );
        expect(id.interactionPipeline.noPermissionToExecuteCommand).not.toBe(
            en.interactionPipeline.noPermissionToExecuteCommand,
        );
    });
});
