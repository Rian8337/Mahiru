import { AccountRebindPresetProcessor } from "@discord/tickets/presets/AccountRebindPresetProcessor";
import { I18nService } from "@services/i18n/I18nService";
import { AccountRebindRejection } from "@services/tickets/IAccountRebindService";
import {
    createFakeAccountRebindService,
    createFakeModal,
    createFakeSupportTicketPreset,
    createFakeUser,
} from "@test/fakes";
import { TextInputStyle } from "discord.js";
import { describe, expect, it } from "vitest";

describe("AccountRebindPresetProcessor", () => {
    function createProcessor() {
        const service = createFakeAccountRebindService();

        return {
            service,
            processor: new AccountRebindPresetProcessor(
                service,
                new I18nService(),
            ),
        };
    }

    function createSubmission(reason = "New Discord account") {
        const interaction = createFakeModal({
            customId: "ticket-create-with-preset#1",
            user: createFakeUser({ id: "user" }),
            fields: { username: "name", email: "a@b.c", reason },
        });

        return {
            userId: interaction.user.id,
            language: "en" as const,
            fields: interaction.fields,
        };
    }

    it("belongs to preset 1", () => {
        expect(createProcessor().processor.presetId).toBe(1);
    });

    it("builds the account rebind modal", () => {
        const modal = createProcessor()
            .processor.buildModal(createFakeSupportTicketPreset(), "en")
            .toJSON();

        expect(modal).toMatchObject({
            custom_id: "ticket-create-with-preset#1",
            title: "Rebind",
        });
        expect(modal.components).toMatchObject([
            {
                components: [
                    {
                        custom_id: "username",
                        style: TextInputStyle.Short,
                        required: true,
                        min_length: 2,
                        max_length: 20,
                        label: "osu!droid Account Username",
                    },
                ],
            },
            {
                components: [
                    {
                        custom_id: "email",
                        style: TextInputStyle.Short,
                        required: true,
                        max_length: 100,
                        label: "osu!droid Account Email",
                        placeholder:
                            "Email of the osu!droid account entered above.",
                    },
                ],
            },
            {
                components: [
                    {
                        custom_id: "reason",
                        style: TextInputStyle.Paragraph,
                        required: true,
                        max_length: 1250,
                        label: "Reason",
                        placeholder:
                            "Your reason for moving the bind of the osu!droid account. Please be as specific as possible.",
                    },
                ],
            },
        ]);
    });

    it("gives the submission to the service and returns its ticket", async () => {
        const { processor, service } = createProcessor();
        const ticket = {
            title: "Title",
            description: "Description",
            assigneeIds: ["staff"],
        };

        service.prepareTicket.mockResolvedValue({ ticket });

        await expect(
            processor.processSubmission(createSubmission()),
        ).resolves.toEqual({ ticket });
        expect(service.prepareTicket).toHaveBeenCalledExactlyOnceWith({
            userId: "user",
            username: "name",
            email: "a@b.c",
            reason: "New Discord account",
        });
    });

    it.each([
        [
            "PlayerNotFound",
            AccountRebindRejection.PlayerNotFound,
            "I'm sorry, I couldn't find that account's profile.",
        ],
        [
            "IncorrectEmail",
            AccountRebindRejection.IncorrectEmail,
            "I'm sorry, the email you have entered is not associated with the osu!droid account you have entered.",
        ],
        [
            "AccountNotBound",
            AccountRebindRejection.AccountNotBound,
            "I'm sorry, that osu!droid account is not bound to any Discord account.",
        ],
        [
            "AlreadyBoundToUser",
            AccountRebindRejection.AlreadyBoundToUser,
            "I'm sorry, the osu!droid account is already bound to your Discord account.",
        ],
    ])("explains %s and echoes the reason", async (_, rejection, text) => {
        const { processor, service } = createProcessor();

        service.prepareTicket.mockResolvedValue({ rejection });

        await expect(
            processor.processSubmission(createSubmission()),
        ).resolves.toEqual({
            rejection: `${text} For copying convenience, here was your reason:\n\nNew Discord account`,
        });
    });

    it("echoes a reason with a placeholder unchanged", async () => {
        const { processor, service } = createProcessor();

        service.prepareTicket.mockResolvedValue({
            rejection: AccountRebindRejection.PlayerNotFound,
        });

        await expect(
            processor.processSubmission(createSubmission("100%s")),
        ).resolves.toEqual({
            rejection:
                "I'm sorry, I couldn't find that account's profile. For copying convenience, here was your reason:\n\n100%s",
        });
    });
});
