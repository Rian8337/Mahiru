import { dependencyTokens } from "@dependencies/tokens";
import { createFakeBoosterRoleService, createFakeResponder } from "@test/fakes";
import { createHandlerScope } from "@test/setup/createHandlerScope";

// The scope makes the test container the current one, because the legacy
// `MessageCreator` reads the config through it. Tests resolve the handler from
// `scope.container` after binding the scope with `await using`, so that a
// failed resolve still restores the container.
export async function createBoosterScope() {
    const responder = createFakeResponder();
    const service = createFakeBoosterRoleService();

    const scope = await createHandlerScope({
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

    return Object.assign(scope, { responder, service });
}
