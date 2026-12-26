import { dependencyTokens } from "@dependencies/tokens";
import type { IPromptService } from "@discord/IPromptService";
import {
    createFakeChatInput,
    createFakeMember,
    createFakeRole,
    createFakeSupportTicketPresetRepository,
    createFakeTicketPresetProcessorRegistry,
    createFakeUser,
    type FakeChatInputOptions,
} from "@test/fakes";
import { testConfig } from "@test/setup/testConfig";
import { createSupportTicketTestContainer } from "@test/unit/interactions/buttons/Support Ticket/createSupportTicketTestContainer";
import {
    Collection,
    isJSONEncodable,
    type APIEmbed,
    type User,
} from "discord.js";
import type { Mocked } from "vitest";

/**
 * Builds the container of `createSupportTicketTestContainer`, with a fake
 * preset repository and preset processor registry on top.
 */
export async function createTicketTestContainer() {
    const harness = await createSupportTicketTestContainer();
    const presetRepository = createFakeSupportTicketPresetRepository();
    const registry = createFakeTicketPresetProcessorRegistry();

    harness.container.registerInstance(
        dependencyTokens.supportTicketPresetRepository,
        presetRepository,
    );
    harness.container.registerInstance(
        dependencyTokens.ticketPresetProcessorRegistry,
        registry,
    );

    return Object.assign(harness, {
        presetRepository,
        registry,
    });
}

/**
 * Creates a `/ticket` command run by the user `"author"`, who is not staff.
 *
 * @param options Overrides for the defaults.
 */
export function createTicketCommand(
    options: Partial<FakeChatInputOptions> = {},
) {
    return createFakeChatInput({
        commandName: "ticket",
        user: createFakeUser({ id: "author" }),
        ...options,
    });
}

/**
 * Creates the user and member of a staff member, to spread into a command.
 */
export function createStaff(
    user: User = createFakeUser({ id: "staff" }),
    displayColor = 0,
) {
    const staffRole = createFakeRole({ id: testConfig.verifyPerm[0] });

    return {
        user,
        member: createFakeMember({
            user,
            displayColor,
            roles: new Collection([[staffRole.id, staffRole]]),
        }),
    };
}

/**
 * Renders a page of the list that was shown through the fake prompt service.
 *
 * @param prompt The fake prompt service.
 * @param page The page, starting at 1.
 * @returns The data of the page's only embed.
 */
export function renderShownPage(
    prompt: Mocked<IPromptService>,
    page: number,
): APIEmbed {
    const embed = prompt.showPages.mock.calls[0][4](page).embeds?.[0];

    if (!embed) {
        throw new Error("No list was shown.");
    }

    return isJSONEncodable(embed) ? embed.toJSON() : embed;
}
