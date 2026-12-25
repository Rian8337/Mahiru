import { dependencyTokens } from "@dependencies/tokens";
import {
    createFakePromptService,
    createFakeResponder,
    createFakeSupportTicketPresenter,
    createFakeSupportTicketRepository,
    createFakeSupportTicketService,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";

/**
 * Builds a test container with a fake responder, ticket repository, ticket
 * service, ticket presenter and prompt service, and the real message formatter.
 *
 * Bind the result with `await using`, then resolve the handler from
 * `container`, so that a failed resolve still disposes the container.
 */
export async function createSupportTicketTestContainer() {
    const responder = createFakeResponder();
    const service = createFakeSupportTicketService();
    const prompt = createFakePromptService();
    const repository = createFakeSupportTicketRepository();
    const presenter = createFakeSupportTicketPresenter();

    const container = await createTestContainer({
        overrides: (child) => {
            child.registerInstance(
                dependencyTokens.interactionResponder,
                responder,
            );
            child.registerInstance(
                dependencyTokens.supportTicketService,
                service,
            );
            child.registerInstance(dependencyTokens.promptService, prompt);
            child.registerInstance(
                dependencyTokens.supportTicketRepository,
                repository,
            );
            child.registerInstance(
                dependencyTokens.supportTicketPresenter,
                presenter,
            );
        },
    });

    return {
        container,
        responder,
        service,
        prompt,
        repository,
        presenter,
        // A getter, so that the resolve runs after the caller has bound the
        // result with `await using`, and a failed resolve still disposes it.
        get formatter() {
            return container.resolve(dependencyTokens.messageFormatter);
        },
        [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
    };
}
