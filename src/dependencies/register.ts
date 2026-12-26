import type { ILegacyCommandSettingsState } from "@services/commands/ILegacyCommandSettingsState";
import type { DependencyContainer, InjectionToken } from "tsyringe";
import {
    injectableClassesKey,
    multiRegistrationKey,
    registrationTokenKey,
} from "./decorator";
import type { RuntimeInstances } from "./RuntimeInstances";
import { dependencyTokens } from "./tokens";

// Side-effect imports of each folder's barrel go here, so decorators run.
import "@core/interactions/InteractionDispatcher";
import "@core/interactions/InteractionLoader";
import "@core/startup/index";
import "@core/interactions/InteractionRegistry";
import "@core/interactions/pipeline/index";
import "@core/interactions/routers/index";
import "@discord/index";
import "@repositories/index";
import "@services/index";

/**
 * Registers the runtime instances, then every class decorated with `Injectable`
 * or `MultiInjectable` as a singleton under its registration token.
 *
 * @param container The container to register into.
 * @param instances The dependencies created at runtime.
 * @throws If two classes share a single token, or a class has no token.
 */
export function registerDependencies(
    container: DependencyContainer,
    instances: RuntimeInstances,
) {
    container.registerInstance(dependencyTokens.config, instances.config);

    container.registerInstance(dependencyTokens.dependencyContainer, container);
    container.registerInstance(
        dependencyTokens.resourceDisposableStack,
        instances.resourceDisposableStack,
    );

    container.registerInstance(
        dependencyTokens.resourceDisposer,
        instances.resourceDisposer,
    );

    container.registerInstance(
        dependencyTokens.processExit,
        instances.processExit,
    );

    container.registerInstance(
        dependencyTokens.shutdownTimeoutMs,
        instances.shutdownTimeoutMs,
    );

    container.registerInstance(
        dependencyTokens.discordClient,
        instances.discordClient,
    );

    container.registerInstance(dependencyTokens.aliceDb, instances.aliceDb);
    container.registerInstance(dependencyTokens.elainaDb, instances.elainaDb);

    container.registerInstance(
        dependencyTokens.officialDb,
        instances.officialDb,
    );

    const classes: (new (...args: never[]) => unknown)[] =
        Reflect.getMetadata(injectableClassesKey, globalThis) ?? [];

    const singleTokenClassNames = new Map<InjectionToken, string>();

    for (const cls of classes) {
        const token: InjectionToken | undefined = Reflect.getMetadata(
            registrationTokenKey,
            cls,
        );

        if (token === undefined) {
            throw new Error(`Class ${cls.name} has no registration token`);
        }

        if (!Reflect.getMetadata(multiRegistrationKey, cls)) {
            const otherName = singleTokenClassNames.get(token);

            if (otherName !== undefined) {
                throw new Error(
                    `Classes ${otherName} and ${cls.name} are both registered under the single token ${String(token)}`,
                );
            }

            singleTokenClassNames.set(token, cls.name);
        }

        container.registerSingleton(token, cls);
    }

    // The same singleton, under the token that exposes its mutable state. The
    // cast is needed because the two tokens are typed by different interfaces
    // of the one class.
    container.register(dependencyTokens.legacyCommandSettingsState, {
        useToken:
            dependencyTokens.commandSettingsStore as InjectionToken<ILegacyCommandSettingsState>,
    });
}
