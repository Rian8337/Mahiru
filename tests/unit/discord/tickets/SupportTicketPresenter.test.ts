import { Constants } from "@core/Constants";
import { dependencyTokens } from "@dependencies/tokens";
import { SupportTicketStatus } from "@enums/ticket/SupportTicketStatus";
import { Symbols } from "@enums/utils/Symbols";
import { createFakeSupportTicket, createFakeUser } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import {
    ButtonStyle,
    channelLink,
    Colors,
    ComponentType,
    messageLink,
    TextInputStyle,
    time,
    TimestampStyles,
} from "discord.js";
import { describe, expect, it } from "vitest";

describe("SupportTicketPresenter", () => {
    async function createPresenter() {
        const container = await createTestContainer();

        return {
            presenter: container.resolve(
                dependencyTokens.supportTicketPresenter,
            ),
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    const createdAt = new Date("2026-01-02T03:04:05Z");
    const closedAt = new Date("2026-01-03T03:04:05Z");

    describe("buildUserEmbed", () => {
        it("shows an open ticket", async () => {
            await using harness = await createPresenter();

            const embed = harness.presenter
                .buildUserEmbed(createFakeSupportTicket({ createdAt }), "en")
                .toJSON();

            expect(embed.title).toBe("Broken");
            expect(embed.color).toBe(Colors.LuminousVividPink);
            expect(embed.timestamp).toBe(createdAt.toISOString());
            expect(embed.footer?.text).toBe("Status: Open | Mahiru Shiina");
            expect(embed.fields).toEqual([
                { name: "Author", value: "<@author> (author)", inline: true },
                { name: "Assignees", value: "None" },
                { name: "Description", value: "It does not work" },
            ]);
        });

        it("shows a closed ticket with its close date, assignees and preset", async () => {
            await using harness = await createPresenter();

            const embed = harness.presenter
                .buildUserEmbed(
                    createFakeSupportTicket({
                        createdAt,
                        closedAt,
                        status: SupportTicketStatus.closed,
                        assigneeIds: ["a", "b"],
                        presetId: 1,
                    }),
                    "en",
                )
                .toJSON();

            expect(embed.color).toBe(Colors.Purple);
            expect(embed.footer?.text).toBe(
                "Status: Closed | Created from preset ID 1 | Mahiru Shiina",
            );
            expect(embed.fields).toEqual([
                { name: "Author", value: "<@author> (author)", inline: true },
                {
                    name: "Closed Date",
                    value: time(closedAt, TimestampStyles.LongDateTime),
                    inline: true,
                },
                { name: "Assignees", value: "- <@a> (a)\n- <@b> (b)" },
                { name: "Description", value: "It does not work" },
            ]);
        });

        async function buildDescriptionFields(description: string) {
            await using harness = await createPresenter();

            const { fields = [] } = harness.presenter
                .buildUserEmbed(createFakeSupportTicket({ description }), "en")
                .toJSON();

            // The author and assignee fields come first.
            return fields.slice(2);
        }

        const words = (length: number) =>
            "word ".repeat(length).slice(0, length);

        it.each([
            {
                name: "1,024 characters",
                description: "a".repeat(1024),
                count: 1,
            },
            {
                name: "1,025 characters",
                description: "a".repeat(1025),
                count: 2,
            },
            {
                name: "1,500 characters",
                description: "a".repeat(1500),
                count: 2,
            },
            {
                name: "1,024 characters of words",
                description: words(1024),
                count: 1,
            },
            {
                name: "1,025 characters of words",
                description: words(1025),
                count: 2,
            },
            {
                name: "1,500 characters of words",
                description: words(1500),
                count: 2,
            },
            {
                name: "an emoji across the limit",
                description: `${"a".repeat(1023)}😀${"b".repeat(100)}`,
                count: 2,
            },
            {
                name: "a space before a long word",
                description: ` ${"a".repeat(1100)}`,
                count: 2,
            },
        ])(
            "splits a description of $name without losing text",
            async ({ description, count }) => {
                const fields = await buildDescriptionFields(description);

                expect(fields.map((field) => field.name)).toEqual(
                    ["Description", "\u200b"].slice(0, count),
                );
                expect(fields.map((field) => field.value).join("")).toBe(
                    description,
                );

                for (const { value } of fields) {
                    expect(value.length).toBeLessThanOrEqual(1024);
                    expect(value.trim()).not.toBe("");
                    // No half of a surrogate pair is on its own.
                    expect(value).not.toMatch(/\p{Surrogate}/u);
                }
            },
        );

        // Discord rejects a field without visible text.
        it.each([
            {
                name: "trailing spaces",
                description: `${"a".repeat(1000)}${" ".repeat(100)}`,
                text: "a".repeat(1000),
            },
            {
                name: "a trailing newline past the limit",
                description: `${"a".repeat(1024)}\n`,
                text: "a".repeat(1024),
            },
            {
                name: "leading spaces",
                description: `${" ".repeat(1100)}a`,
                text: "a",
            },
        ])(
            "leaves out blank parts for $name",
            async ({ description, text }) => {
                const fields = await buildDescriptionFields(description);

                expect(fields).toHaveLength(1);
                expect(fields[0].name).toBe("Description");
                expect(fields[0].value.trim()).toBe(text);
            },
        );

        it("splits after the last whitespace within the limit", async () => {
            const head = `${"a".repeat(600)}\n${"b".repeat(300)} `;
            const tail = "c".repeat(400);

            const fields = await buildDescriptionFields(head + tail);

            expect(fields.map((field) => field.value)).toEqual([head, tail]);
        });
    });

    describe("buildStaffEmbed", () => {
        it("shows an open ticket in green", async () => {
            await using harness = await createPresenter();

            const embed = harness.presenter
                .buildStaffEmbed(
                    createFakeSupportTicket({ createdAt, presetId: 1 }),
                )
                .toJSON();

            expect(embed.title).toBe("Broken");
            expect(embed.color).toBe(Colors.Green);
            expect(embed.timestamp).toBe(createdAt.toISOString());
            expect(embed.footer?.text).toBe(
                "Status: Open | Created from preset ID 1 | Mahiru Shiina",
            );
            expect(embed.fields).toEqual([
                { name: "Author", value: "<@author> (author)", inline: true },
                { name: "Assignees", value: "None" },
                { name: "Description", value: "It does not work" },
            ]);
        });

        it("shows a closed ticket in purple with its close date", async () => {
            await using harness = await createPresenter();

            const embed = harness.presenter
                .buildStaffEmbed(
                    createFakeSupportTicket({
                        closedAt,
                        status: SupportTicketStatus.closed,
                    }),
                )
                .toJSON();

            expect(embed.color).toBe(Colors.Purple);
            expect(embed.fields?.map((field) => field.name)).toEqual([
                "Author",
                "Closed Date",
                "Assignees",
                "Description",
            ]);
        });

        it.each([
            { length: 250, value: "a".repeat(250) },
            { length: 251, value: `${"a".repeat(248)}...` },
            { length: 1500, value: `${"a".repeat(248)}...` },
        ])(
            "shortens a description of $length characters only above 250",
            async ({ length, value }) => {
                await using harness = await createPresenter();

                const embed = harness.presenter.buildStaffEmbed(
                    createFakeSupportTicket({
                        description: "a".repeat(length),
                    }),
                );

                expect(embed.toJSON().fields?.at(-1)?.value).toBe(value);
            },
        );
    });

    function button(
        style: ButtonStyle,
        emoji: Symbols,
        label: string,
        customId: string,
    ) {
        return {
            type: ComponentType.Button,
            custom_id: customId,
            emoji: { animated: false, name: emoji },
            style,
            label,
        };
    }

    function linkButton(label: string, url: string) {
        return {
            type: ComponentType.Button,
            emoji: {
                animated: false,
                name: Symbols.magnifyingGlassTiltedRight,
            },
            style: ButtonStyle.Link,
            label,
            url,
        };
    }

    function row(...components: object[]) {
        return { type: ComponentType.ActionRow, components };
    }

    const reopenButton = button(
        ButtonStyle.Primary,
        Symbols.outboxTray,
        "Open",
        "reopenSupportTicket#thread",
    );

    const closedTicket = () =>
        createFakeSupportTicket({
            status: SupportTicketStatus.closed,
            closedAt: new Date(),
        });
    const oldTicket = () =>
        createFakeSupportTicket({
            status: SupportTicketStatus.closed,
            closedAt: new Date(0),
        });

    describe("buildControlPanelButtons", () => {
        const tracker = linkButton(
            "Tracker (Staff Only)",
            messageLink(
                Constants.supportTicketStaffChannel,
                "tracking",
                Constants.mainServer,
            ),
        );

        it.each([
            {
                name: "an open ticket",
                ticket: createFakeSupportTicket,
                expected: [
                    row(
                        {
                            ...button(
                                ButtonStyle.Primary,
                                Symbols.pencil,
                                "Edit",
                                "editSupportTicket#thread",
                            ),
                            disabled: false,
                        },
                        button(
                            ButtonStyle.Danger,
                            Symbols.inboxTray,
                            "Close",
                            "closeSupportTicket#thread",
                        ),
                        button(
                            ButtonStyle.Danger,
                            Symbols.books,
                            "Move (Staff Only)",
                            "moveSupportTicket#thread",
                        ),
                        tracker,
                    ),
                ],
            },
            {
                name: "a closed ticket that can be reopened",
                ticket: closedTicket,
                expected: [row(reopenButton, tracker)],
            },
            {
                name: "a ticket that is too old to reopen",
                ticket: oldTicket,
                expected: [row(tracker)],
            },
        ])("builds the buttons of $name", async ({ ticket, expected }) => {
            await using harness = await createPresenter();

            expect(
                harness.presenter
                    .buildControlPanelButtons(ticket(), "en")
                    .map((builder) => builder.toJSON()),
            ).toEqual(expected);
        });
    });

    describe("buildTrackingButtons", () => {
        const channel = linkButton(
            "User Ticket Channel",
            channelLink("thread", Constants.mainServer),
        );

        it.each([
            {
                name: "an open ticket",
                ticket: createFakeSupportTicket,
                expected: [
                    row(
                        {
                            ...button(
                                ButtonStyle.Primary,
                                Symbols.bookmark,
                                "Assign",
                                "assignSupportTicket#thread",
                            ),
                            disabled: false,
                        },
                        {
                            ...button(
                                ButtonStyle.Secondary,
                                Symbols.label,
                                "Unassign",
                                "unassignSupportTicket#thread",
                            ),
                            disabled: false,
                        },
                        {
                            ...button(
                                ButtonStyle.Secondary,
                                Symbols.pencil,
                                "Edit",
                                "editSupportTicket#thread",
                            ),
                            disabled: false,
                        },
                        button(
                            ButtonStyle.Danger,
                            Symbols.books,
                            "Move",
                            "moveSupportTicket#thread",
                        ),
                        button(
                            ButtonStyle.Danger,
                            Symbols.inboxTray,
                            "Close",
                            "closeSupportTicket#thread",
                        ),
                    ),
                    row(channel),
                ],
            },
            {
                name: "a closed ticket that can be reopened",
                ticket: closedTicket,
                expected: [row(reopenButton, channel)],
            },
            {
                name: "a ticket that is too old to reopen",
                ticket: oldTicket,
                expected: [row(channel)],
            },
        ])("builds the buttons of $name", async ({ ticket, expected }) => {
            await using harness = await createPresenter();

            expect(
                harness.presenter
                    .buildTrackingButtons(ticket())
                    .map((builder) => builder.toJSON()),
            ).toEqual(expected);
        });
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
