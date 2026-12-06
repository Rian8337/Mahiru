import { Constants } from "@core/Constants";
import { resources } from "@locales/resources";
import type { Language } from "@localization/base/Language";
import { ConstantsLocalization } from "@localization/core/constants/ConstantsLocalization";
import { I18nService } from "@services/i18n/I18nService";
import { describe, expect, it } from "vitest";

const languages: readonly Language[] = ["en", "kr", "id", "es"];

type Key =
    | "debugModeActive"
    | "commandNotFound"
    | "maintenanceMode"
    | "noPermissionToExecuteCommand"
    | "requiredPermissions"
    | "commandInCooldown"
    | "commandExecutionFailed";

// The texts as users see them. They were ported verbatim from the
// `Run*Localization` classes of the legacy dispatchers, and Indonesian has no
// translation of its own for most of them, as it had none there, so it shows
// the English text. They are pinned here because the JSON is the only source
// now: changing a text on purpose means changing it here too.
const pinnedTexts: Record<Language, Record<Key, string>> = {
    en: {
        debugModeActive:
            "I'm sorry, I'm in debug mode now. I cannot accept commands from anyone beside bot owners!",
        commandNotFound: "I'm sorry, I cannot find the command with that name.",
        maintenanceMode:
            "I'm sorry, I'm currently under maintenance due to `{{reason}}`. Please try again later!",
        noPermissionToExecuteCommand:
            "I'm sorry, you do not have the permission to execute this command.",
        requiredPermissions: "You need these permissions: {{permissions}}",
        commandInCooldown:
            "Hey, calm down with the command! I need to rest too, you know.",
        commandExecutionFailed:
            "I'm sorry, I encountered an error when processing the command.",
    },
    kr: {
        debugModeActive:
            "죄송해요, 전 지금 디버그 모드에요. 오직 봇 소유자들의 명령어만 받을 수 있어요!",
        commandNotFound: "죄송해요, 그런 이름의 명령어를 찾지 못했어요.",
        maintenanceMode:
            "죄송해요, 전 다음 이유로 점검중이에요: `{{reason}}`. 나중에 다시 시도해 주세요!",
        noPermissionToExecuteCommand:
            "죄송해요, 이 명령어를 실행할 권한이 없어요.",
        requiredPermissions: "이 권한들이 필요해요: {{permissions}}",
        commandInCooldown:
            "저기, 명령어를 천천히 사용해 주세요! 아시다시피, 저도 좀 쉬어야죠.",
        commandExecutionFailed:
            "죄송합니다, 명령을 처리하는 중에 오류가 발생했습니다.",
    },
    id: {
        debugModeActive:
            "I'm sorry, I'm in debug mode now. I cannot accept commands from anyone beside bot owners!",
        commandNotFound: "I'm sorry, I cannot find the command with that name.",
        maintenanceMode:
            "I'm sorry, I'm currently under maintenance due to `{{reason}}`. Please try again later!",
        noPermissionToExecuteCommand:
            "Maaf, kamu tidak memiliki izin untuk mengeksekusi perintah ini.",
        requiredPermissions: "You need these permissions: {{permissions}}",
        commandInCooldown:
            "Hey, calm down with the command! I need to rest too, you know.",
        commandExecutionFailed:
            "I'm sorry, I encountered an error when processing the command.",
    },
    es: {
        debugModeActive:
            "Lo siento, estoy en modo de pruebas ahora. No puedo aceptar comandos de nadie, excepto dueños del bot!",
        commandNotFound:
            "Lo siento, no puedo encontrar el comando con ese nombre.",
        maintenanceMode:
            "Lo siento, me encuentro en mantenimiento con motivo de `{{reason}}`. Por favor, intenta de nuevo más tarde!",
        noPermissionToExecuteCommand:
            "Lo siento, no tienes permisos para usar este comando.",
        requiredPermissions: "Tu necesitas estos permisos: {{permissions}}",
        commandInCooldown:
            "Hey, tranquilo con los comandos! Necesito descansar no?",
        commandExecutionFailed:
            "Lo siento, encontré un error al procesar el comando.",
    },
};

// Special characters that i18next could treat as syntax or as replacement patterns.
const awkwardValue = "$& $1 {{reason}} $t(x) <b>&amp;</b> `tick` 100%";

describe("the interactionPipeline namespace", () => {
    const i18n = new I18nService();

    it("has the same keys in every language", () => {
        const keys = Object.keys(resources.en.interactionPipeline).sort();

        expect(keys).toEqual(Object.keys(pinnedTexts.en).sort());

        for (const language of languages) {
            expect(
                Object.keys(resources[language].interactionPipeline).sort(),
            ).toEqual(keys);
        }
    });

    describe.each(languages)("in %s", (language) => {
        it.each([
            "debugModeActive",
            "commandNotFound",
            "noPermissionToExecuteCommand",
            "commandInCooldown",
            "commandExecutionFailed",
        ] as const)("keeps %s as it was ported", (key) => {
            expect(i18n.translate(language, `interactionPipeline:${key}`)).toBe(
                pinnedTexts[language][key],
            );
        });

        it("keeps maintenanceMode as it was ported, with the reason interpolated", () => {
            expect(
                i18n.translate(
                    language,
                    "interactionPipeline:maintenanceMode",
                    {
                        reason: awkwardValue,
                    },
                ),
            ).toBe(
                pinnedTexts[language].maintenanceMode.replace(
                    "{{reason}}",
                    () => awkwardValue,
                ),
            );
        });

        it("keeps requiredPermissions as it was ported, with the permissions interpolated", () => {
            expect(
                i18n.translate(
                    language,
                    "interactionPipeline:requiredPermissions",
                    { permissions: awkwardValue },
                ),
            ).toBe(
                pinnedTexts[language].requiredPermissions.replace(
                    "{{permissions}}",
                    () => awkwardValue,
                ),
            );
        });

        it("keeps noPermissionToExecuteCommand equal to the shared no-permission text", () => {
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

    it("keeps Indonesian on the English text where it has no translation", () => {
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
