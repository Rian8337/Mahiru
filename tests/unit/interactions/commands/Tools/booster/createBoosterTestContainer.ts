import { dependencyTokens } from "@dependencies/tokens";
import { createFakeBoosterRoleService, createFakeResponder } from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";

/**
 * Builds a test container with a fake responder and a fake booster role
 * service, and the real message formatter.
 *
 * Bind the result with `await using`, then resolve the subcommand from
 * `container`, so that a failed resolve still disposes the container.
 */
export async function createBoosterTestContainer() {
    const responder = createFakeResponder();
    const service = createFakeBoosterRoleService();

    const container = await createTestContainer({
        overrides: (child) => {
            child.registerInstance(
                dependencyTokens.interactionResponder,
                responder,
            );
            child.registerInstance(
                dependencyTokens.boosterRoleService,
                service,
            );
        },
    });

    return {
        container,
        responder,
        service,
        // A getter, so that the resolve runs after the caller has bound the
        // result with `await using`, and a failed resolve still disposes it.
        get formatter() {
            return container.resolve(dependencyTokens.messageFormatter);
        },
        [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
    };
}
