import { Constants } from "@core/Constants";
import { dependencyTokens } from "@dependencies/tokens";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { createFakeSupportTicket, createFakeUser } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { channelLink, ComponentType, TextInputStyle } from "discord.js";
import { describe, expect, it } from "vitest";

describe("LegacySupportTicketPresenter", () => {
    it("builds the user embed of the ticket", async () => {
        await using container = await createTestContainer();
        const presenter = container.resolve(
            dependencyTokens.supportTicketPresenter,
        );

        const embed = presenter.buildUserEmbed(createFakeSupportTicket(), "en");

        expect(embed.data.title).toBe("Broken");
        expect(embed.data.fields).toContainEqual(
            expect.objectContaining({ value: "It does not work" }),
        );
    });

    describe("buildModal", () => {
        const options = {
            customId: "modal",
            modalTitle: "Modal",
            titleLabel: "Title",
            titlePlaceholder: "Enter a title.",
            descriptionLabel: "Description",
            descriptionPlaceholder: "Enter a description.",
        };

        function buildExpected(values?: {
            title: string;
            description: string;
        }) {
            return {
                custom_id: "modal",
                title: "Modal",
                components: [
                    {
                        type: ComponentType.ActionRow,
                        components: [
                            {
                                type: ComponentType.TextInput,
                                custom_id: "title",
                                required: true,
                                style: TextInputStyle.Short,
                                max_length: 100,
                                placeholder: "Enter a title.",
                                label: "Title",
                                ...(values && { value: values.title }),
                            },
                        ],
                    },
                    {
                        type: ComponentType.ActionRow,
                        components: [
                            {
                                type: ComponentType.TextInput,
                                custom_id: "description",
                                required: true,
                                style: TextInputStyle.Paragraph,
                                max_length: 1500,
                                placeholder: "Enter a description.",
                                label: "Description",
                                ...(values && { value: values.description }),
                            },
                        ],
                    },
                ],
            };
        }

        it("builds a title and a description input", async () => {
            await using container = await createTestContainer();
            const presenter = container.resolve(
                dependencyTokens.supportTicketPresenter,
            );

            expect(presenter.buildModal(options).toJSON()).toEqual(
                buildExpected(),
            );
        });

        it("prefills the inputs from a ticket", async () => {
            await using container = await createTestContainer();
            const presenter = container.resolve(
                dependencyTokens.supportTicketPresenter,
            );
            const ticket = { title: "Broken", description: "It does not work" };

            expect(
                presenter.buildModal({ ...options, ticket }).toJSON(),
            ).toEqual(buildExpected(ticket));
        });
    });

    describe("buildListPages", () => {
        const options = {
            title: "Tickets",
            author: createFakeUser(),
            color: 0x123456,
            language: "en",
        } as const;

        it("shows the status and the thread link of each ticket", async () => {
            await using container = await createTestContainer();
            const presenter = container.resolve(
                dependencyTokens.supportTicketPresenter,
            );
            const link = channelLink("thread", Constants.mainServer);

            const pages = presenter.buildListPages({
                ...options,
                // The same number from different authors.
                tickets: [
                    createFakeSupportTicket({ authorId: "a", title: "A" }),
                    createFakeSupportTicket({
                        authorId: "b",
                        title: "B",
                        status: SupportTicketStatus.closed,
                    }),
                ],
            });

            expect(pages).toHaveLength(1);
            expect(pages[0].toJSON()).toMatchObject({
                title: "Tickets",
                color: 0x123456,
                fields: [
                    {
                        name: "1. A",
                        value: `Status: Open | [Go to Ticket Channel](${link})`,
                    },
                    {
                        name: "2. B",
                        value: `Status: Closed | [Go to Ticket Channel](${link})`,
                    },
                ],
            });
        });

        it("puts five tickets on a page and keeps counting on the next", async () => {
            await using container = await createTestContainer();
            const presenter = container.resolve(
                dependencyTokens.supportTicketPresenter,
            );

            const pages = presenter.buildListPages({
                ...options,
                tickets: Array.from({ length: 7 }, (_, index) =>
                    createFakeSupportTicket({
                        id: index + 1,
                        title: `Ticket ${(index + 1).toString()}`,
                    }),
                ),
            });

            expect(
                pages.map((page) =>
                    page.toJSON().fields?.map((field) => field.name),
                ),
            ).toEqual([
                [
                    "1. Ticket 1",
                    "2. Ticket 2",
                    "3. Ticket 3",
                    "4. Ticket 4",
                    "5. Ticket 5",
                ],
                ["6. Ticket 6", "7. Ticket 7"],
            ]);
        });

        it("builds no pages without tickets", async () => {
            await using container = await createTestContainer();
            const presenter = container.resolve(
                dependencyTokens.supportTicketPresenter,
            );

            expect(
                presenter.buildListPages({ ...options, tickets: [] }),
            ).toEqual([]);
        });
    });
});
