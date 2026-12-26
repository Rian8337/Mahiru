import type { ISupportTicketPresenter } from "@discord/tickets/ISupportTicketPresenter";
import { EmbedBuilder, ModalBuilder } from "discord.js";
import { vi, type Mocked } from "vitest";

/**
 * Creates a fake support ticket presenter whose methods are all mocks.
 *
 * By default an embed carries only the ticket's title, there are no buttons, a modal only its
 * custom ID and title, and a list is a single page with only its title. The
 * defaults survive `mockReset`.
 *
 * @returns The fake presenter.
 */
export function createFakeSupportTicketPresenter(): Mocked<ISupportTicketPresenter> {
    return {
        buildUserEmbed: vi.fn((ticket) =>
            new EmbedBuilder().setTitle(ticket.title),
        ),
        buildStaffEmbed: vi.fn((ticket) =>
            new EmbedBuilder().setTitle(ticket.title),
        ),
        buildControlPanelButtons: vi.fn(() => []),
        buildTrackingButtons: vi.fn(() => []),
        buildModal: vi.fn(({ customId, modalTitle }) =>
            new ModalBuilder().setCustomId(customId).setTitle(modalTitle),
        ),
        buildListPages: vi.fn(({ title }) => [
            new EmbedBuilder().setTitle(title),
        ]),
    };
}
