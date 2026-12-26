import type { IButtonInteractionHandler } from "@core/interactions/handlers";
import { dependencyTokens } from "@dependencies/tokens";
import { InitialSupportTicketGuideButton } from "@interactions/buttons/Support Ticket Guide/initialSupportTicketGuide";
import { SupportTicketGuideCreationButton } from "@interactions/buttons/Support Ticket Guide/supportTicketGuideCreation";
import { SupportTicketGuideDosDontsButton } from "@interactions/buttons/Support Ticket Guide/supportTicketGuideDosDonts";
import { SupportTicketGuideHomeButton } from "@interactions/buttons/Support Ticket Guide/supportTicketGuideHome";
import { SupportTicketGuidePresetsButton } from "@interactions/buttons/Support Ticket Guide/supportTicketGuidePresets";
import { SupportTicketGuidePurposeButton } from "@interactions/buttons/Support Ticket Guide/supportTicketGuidePurpose";
import {
    createFakeButton,
    createFakeHandlerContext,
    createFakeMember,
    createFakeResponder,
    createFakeSupportTicketGuidePresenter,
    createFakeUser,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { testConfig } from "@test/setup/testConfig";
import type { InjectionToken } from "tsyringe";
import { describe, expect, it } from "vitest";

interface GuidePage {
    readonly customId: string;
    readonly Button: InjectionToken<IButtonInteractionHandler>;
    readonly responds: "reply" | "update";
    readonly meta: IButtonInteractionHandler["meta"];
    readonly title: string;
    readonly description: string;
}

describe("Support ticket guide buttons", () => {
    const [firstOwner, secondOwner] = testConfig.botOwners;

    const pages: GuidePage[] = [
        {
            customId: "initialSupportTicketGuide",
            Button: InitialSupportTicketGuideButton,
            responds: "reply",
            meta: { replyEphemeral: true },
            title: "Support Ticket Guide",
            description:
                "Welcome to the support ticket guide!\n\nBegin the guide by pressing one of the buttons below.",
        },
        {
            customId: "supportTicketGuideHome",
            Button: SupportTicketGuideHomeButton,
            responds: "update",
            meta: { replyEphemeral: true, instantDeferInDebug: false },
            title: "Support Ticket Guide",
            description:
                "This is a guide on using support tickets.\n\nBegin the guide by pressing one of the buttons below.",
        },
        {
            customId: "supportTicketGuidePurpose",
            Button: SupportTicketGuidePurposeButton,
            responds: "update",
            meta: { replyEphemeral: true, instantDeferInDebug: false },
            title: "Support Ticket Purpose",
            description:
                "Support tickets are a media to contact staff members directly without having to go through Direct Messages.\n\nSupport tickets are only intended for server-related matters (i.e., server offering questions, osu!droid account rebinding, dpp recalculation requests, etc.) If you have game-related matters, please create a post in <#1006369245577347082> instead. In some cases, staff members may move your ticket to another channel that is deemed more suitable.",
        },
        {
            customId: "supportTicketGuideCreation",
            Button: SupportTicketGuideCreationButton,
            responds: "update",
            meta: { replyEphemeral: true, instantDeferInDebug: false },
            title: "Writing a Ticket",
            description:
                'To create a ticket, use the "Create Ticket" button above. Alternatively, you can use the </ticket create:1204482021511135315> command.',
        },
        {
            customId: "supportTicketGuidePresets",
            Button: SupportTicketGuidePresetsButton,
            responds: "update",
            meta: { replyEphemeral: true, instantDeferInDebug: false },
            title: "Ticket Presets",
            description:
                'For commonly asked questions, ticket presets are provided. These are tickets that are prefilled, so that you do not have to write everything from scratch.\n\nTo create a ticket using a preset, press the "Create Ticket with Preset" button above or use the </ticket create:1204482021511135315> command using the `preset` option.',
        },
        {
            customId: "supportTicketGuideDosDonts",
            Button: SupportTicketGuideDosDontsButton,
            responds: "update",
            meta: { replyEphemeral: true, instantDeferInDebug: false },
            title: "DOs and DON'Ts",
            description: [
                "DOs when creating a ticket:",
                "- Include as much details as you can. It will help staff members in assisting you.",
                "- Provide screenshots when necessary. This can be done after creating a ticket.",
                "",
                "DON'Ts when creating a ticket:",
                `- Including your private information. Apart from <@${secondOwner}>, <@${firstOwner}>, and <@210769870848000001>, no one in the staff team has access to the private information of your osu!droid account (excluding your password). Some ticket presets will ask your private information such as email, but these information can only be seen by <@${secondOwner}> and <@210769870848000001>. Should you require private information to be submitted, please move to the Direct Messages of one of those people instead.`,
                "- Creating a ticket for game-related questions or bug reports. These matters should be posted in <#1006369245577347082> instead.",
            ].join("\n"),
        },
    ];

    async function createHarness() {
        const responder = createFakeResponder();
        const presenter = createFakeSupportTicketGuidePresenter();

        const container = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
                child.registerInstance(
                    dependencyTokens.supportTicketGuidePresenter,
                    presenter,
                );
            },
        });

        return {
            container,
            responder,
            presenter,
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    describe.each(pages)(
        "$customId",
        ({ customId, Button, responds, meta, title, description }) => {
            it("keeps the legacy meta", async () => {
                await using harness = await createHarness();

                expect(harness.container.resolve(Button).meta).toEqual(meta);
            });

            it("shows its page", async () => {
                await using harness = await createHarness();
                const button = harness.container.resolve(Button);
                const user = createFakeUser({ id: "u1" });
                const interaction = createFakeButton({
                    customId,
                    user,
                    member: createFakeMember({ user, displayColor: 255 }),
                });

                await button.run(createFakeHandlerContext(interaction));

                expect(
                    harness.presenter.buildPage,
                ).toHaveBeenCalledExactlyOnceWith({
                    customId,
                    title,
                    description,
                    author: user,
                    color: 255,
                    language: "en",
                });
                expect(
                    harness.responder[responds],
                ).toHaveBeenCalledExactlyOnceWith(
                    interaction,
                    harness.presenter.buildPage.mock.results[0].value,
                );
                expect(
                    harness.responder[
                        responds === "reply" ? "update" : "reply"
                    ],
                ).not.toHaveBeenCalled();
            });

            it("sends nothing outside a cached guild", async () => {
                await using harness = await createHarness();
                const button = harness.container.resolve(Button);

                await button.run(
                    createFakeHandlerContext(
                        createFakeButton({ customId, guild: null }),
                    ),
                );

                expect(harness.responder.reply).not.toHaveBeenCalled();
                expect(harness.responder.update).not.toHaveBeenCalled();
            });
        },
    );
});
