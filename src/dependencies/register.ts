import type { ILegacyCommandSettingsState } from "@services/commands/ILegacyCommandSettingsState";
import type { DependencyContainer, InjectionToken } from "tsyringe";
import {
    injectableClassesKey,
    multiRegistrationKey,
    registrationTokenKey,
} from "./decorator";
import type { RuntimeInstances } from "./RuntimeInstances";
import { dependencyTokens } from "./tokens";
import type { SingleToken } from "./tokenTypes";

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
 * @throws If two classes share a single token, a class has no token, or a class
 * uses a token that is filled here.
 */
export function registerDependencies(
    container: DependencyContainer,
    instances: RuntimeInstances,
) {
    // The tokens that this function fills itself, which no class may use. The
    // legacy state is an alias that is registered at the end.
    const filledTokens = new Set<InjectionToken>([
        dependencyTokens.legacyCommandSettingsState,
    ]);

    function registerInstance<T>(token: SingleToken<T>, instance: T) {
        container.registerInstance(token, instance);
        filledTokens.add(token);
    }

    registerInstance(dependencyTokens.config, instances.config);

    registerInstance(dependencyTokens.dependencyContainer, container);
    registerInstance(
        dependencyTokens.resourceDisposableStack,
        instances.resourceDisposableStack,
    );

    registerInstance(
        dependencyTokens.resourceDisposer,
        instances.resourceDisposer,
    );

    registerInstance(dependencyTokens.processExit, instances.processExit);

    registerInstance(
        dependencyTokens.shutdownTimeoutMs,
        instances.shutdownTimeoutMs,
    );

    registerInstance(dependencyTokens.discordClient, instances.discordClient);

    registerInstance(dependencyTokens.aliceDb, instances.aliceDb);
    registerInstance(dependencyTokens.elainaDb, instances.elainaDb);

    registerInstance(dependencyTokens.officialDb, instances.officialDb);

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

        if (filledTokens.has(token)) {
            throw new Error(
                `Class ${cls.name} is registered under ${String(token)}, which registerDependencies already fills`,
            );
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
