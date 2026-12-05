import { injectable } from "tsyringe";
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
        injectable()(target as never);
    };
}

/**
 * Marks a class as a top-level slash command handler.
 */
export const SlashCommandHandler = createHandlerDecorator(
    InteractionKind.SlashCommand,
);

/**
 * Marks a class as a subcommand group handler.
 */
export const SubcommandGroupHandler = createHandlerDecorator(
    InteractionKind.SubcommandGroup,
);

/**
 * Marks a class as a subcommand handler.
 */
export const SubcommandHandler = createHandlerDecorator(
    InteractionKind.Subcommand,
);

/**
 * Marks a class as a user context menu command handler.
 */
export const UserContextMenuHandler = createHandlerDecorator(
    InteractionKind.UserContextMenu,
);

/**
 * Marks a class as a message context menu command handler.
 */
export const MessageContextMenuHandler = createHandlerDecorator(
    InteractionKind.MessageContextMenu,
);

/**
 * Marks a class as a button handler.
 */
export const ButtonHandler = createHandlerDecorator(InteractionKind.Button);

/**
 * Marks a class as a modal handler.
 */
export const ModalHandler = createHandlerDecorator(InteractionKind.Modal);

/**
 * Marks a class as an autocomplete handler.
 */
export const AutocompleteHandler = createHandlerDecorator(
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
