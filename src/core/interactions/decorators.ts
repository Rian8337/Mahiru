import { makeInjectable } from "@dependencies/makeInjectable";
import { InteractionKind } from "./InteractionKind";

/**
 * Metadata key holding the `InteractionKind` of a handler class.
 */
export const interactionKindMetadataKey = "mahiru:interactionKind";

// Handler decorators deliberately do not use `Injectable`: the interaction
// loader registers each discovered class under its kind's token, so the class
// must stay out of the global list that `registerDependencies` registers.
function createHandlerDecorator(kind: InteractionKind): () => ClassDecorator {
    return () => (target) => {
        Reflect.defineMetadata(interactionKindMetadataKey, kind, target);

        // Makes constructor `@inject` parameters work for the class.
        makeInjectable(target as never);
    };
}

/**
 * Marks a class as a chat input command handler.
 */
export const ChatInputInteractionHandler = createHandlerDecorator(
    InteractionKind.ChatInput,
);

/**
 * Marks a class as a subcommand group handler.
 */
export const SubcommandGroupInteractionHandler = createHandlerDecorator(
    InteractionKind.SubcommandGroup,
);

/**
 * Marks a class as a subcommand handler.
 */
export const SubcommandInteractionHandler = createHandlerDecorator(
    InteractionKind.Subcommand,
);

/**
 * Marks a class as a user context menu command handler.
 */
export const UserContextMenuInteractionHandler = createHandlerDecorator(
    InteractionKind.UserContextMenu,
);

/**
 * Marks a class as a message context menu command handler.
 */
export const MessageContextMenuInteractionHandler = createHandlerDecorator(
    InteractionKind.MessageContextMenu,
);

/**
 * Marks a class as a button handler.
 */
export const ButtonInteractionHandler = createHandlerDecorator(
    InteractionKind.Button,
);

/**
 * Marks a class as a modal submit handler.
 */
export const ModalSubmitInteractionHandler = createHandlerDecorator(
    InteractionKind.ModalSubmit,
);

/**
 * Marks a class as an autocomplete handler.
 */
export const AutocompleteInteractionHandler = createHandlerDecorator(
    InteractionKind.Autocomplete,
);

/**
 * Gets the kind of handler that a class was decorated as.
 *
 * Only the class's own decoration counts, so a subclass of a decorated class
 * is not a handler unless it is decorated itself.
 *
 * @param value The value to check, such as a module export.
 * @returns The handler kind, or `undefined` if the value is not a decorated handler class.
 */
export function getInteractionKind(
    value: unknown,
): InteractionKind | undefined {
    if (typeof value !== "function") {
        return undefined;
    }

    return Reflect.getOwnMetadata(interactionKindMetadataKey, value);
}
