import { EventUtil } from "@structures/core/EventUtil";
import { AttachmentBuilder, TextChannel } from "discord.js";
import consola from "consola";
import { Config } from "@core/Config";

export const run: EventUtil["run"] = async (client, error: Error) => {
    consola.error(error);

    // Do not send logs to error log channel while in debug mode.
    if (Config.isDebug) {
        return;
    }

    // A failure here must only be logged. Letting it reject would report it
    // through the same "error" event, which would run this utility again and
    // loop.
    try {
        const errorLogChannel: TextChannel = <TextChannel>(
            await client.channels.fetch("833903416475516939")
        );

        if (!errorLogChannel) {
            return;
        }

        const attachment: AttachmentBuilder = new AttachmentBuilder(
            Buffer.from(error.stack!),
            { name: "stack.txt" },
        );

        await errorLogChannel.send({
            content: `[${new Date().toUTCString()}] Error occurred: ${
                error.message
            }`,
            files: [attachment],
        });
    } catch (e) {
        consola.error("Failed to send the error to the error log channel", e);
    }
};

export const config: EventUtil["config"] = {
    description: "Responsible for logging errors to the error log channel.",
    togglePermissions: ["BotOwner"],
    toggleScope: ["GLOBAL"],
    debugEnabled: true,
};
