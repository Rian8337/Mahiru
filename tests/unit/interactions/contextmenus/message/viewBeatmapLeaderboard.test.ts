import { dependencyTokens } from "@dependencies/tokens";
import { ViewBeatmapLeaderboardContextMenu } from "@interactions/contextmenus/message/viewBeatmapLeaderboard";
import {
    createFakeBeatmapLeaderboardPresenter,
    createFakeBeatmapLookupService,
    createFakeHandlerContext,
    createFakeMessage,
    createFakeMessageContextMenu,
    createFakeResponder,
} from "@test/fakes";
import { createTestContainer } from "@test/setup/createTestContainer";
import { describe, expect, it } from "vitest";

describe("ViewBeatmapLeaderboardContextMenu", () => {
    // Tests resolve the handler from `harness.container` after binding the
    // harness with `await using`, so that a failed resolve still disposes the
    // container.
    async function createHarness() {
        const responder = createFakeResponder();
        const lookup = createFakeBeatmapLookupService();
        const presenter = createFakeBeatmapLeaderboardPresenter();

        const container = await createTestContainer({
            overrides: (child) => {
                child.registerInstance(
                    dependencyTokens.interactionResponder,
                    responder,
                );
                child.registerInstance(
                    dependencyTokens.beatmapLookupService,
                    lookup,
                );
                child.registerInstance(
                    dependencyTokens.beatmapLeaderboardPresenter,
                    presenter,
                );
            },
        });

        return {
            container,
            responder,
            lookup,
            presenter,
            get formatter() {
                return container.resolve(dependencyTokens.messageFormatter);
            },
            [Symbol.asyncDispose]: () => container[Symbol.asyncDispose](),
        };
    }

    function createInteraction() {
        return createFakeMessageContextMenu({
            commandName: "View Beatmap Leaderboard",
            targetMessage: createFakeMessage(),
        });
    }

    it("keeps the legacy definition", async () => {
        await using harness = await createHarness();
        const menu = harness.container.resolve(
            ViewBeatmapLeaderboardContextMenu,
        );

        expect(menu.data.name).toBe("View Beatmap Leaderboard");
        expect(menu.meta).toEqual({ replyEphemeral: true });
    });

    it("replies beatmapNotFound when the message has no beatmap", async () => {
        await using harness = await createHarness();
        const menu = harness.container.resolve(
            ViewBeatmapLeaderboardContextMenu,
        );
        const interaction = createInteraction();

        await menu.run(createFakeHandlerContext(interaction, "en"));

        expect(
            harness.lookup.getBeatmapIdFromMessage,
        ).toHaveBeenCalledExactlyOnceWith(interaction.targetMessage);
        expect(harness.lookup.getBeatmapHash).not.toHaveBeenCalled();
        expect(harness.presenter.showLeaderboard).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "I'm sorry, I cannot find the beatmap that you are looking for!",
                ),
            },
        );
    });

    it("replies beatmapNotFound when the beatmap lookup fails", async () => {
        await using harness = await createHarness();
        const menu = harness.container.resolve(
            ViewBeatmapLeaderboardContextMenu,
        );
        const interaction = createInteraction();

        harness.lookup.getBeatmapIdFromMessage.mockReturnValue(123);

        await menu.run(createFakeHandlerContext(interaction, "es"));

        expect(harness.lookup.getBeatmapHash).toHaveBeenCalledExactlyOnceWith(
            123,
        );
        expect(harness.presenter.showLeaderboard).not.toHaveBeenCalled();
        expect(harness.responder.reply).toHaveBeenCalledExactlyOnceWith(
            interaction,
            {
                content: harness.formatter.formatReject(
                    "Lo siento, no puedo encontrar el mapa que estas buscando!",
                ),
            },
        );
    });

    it("shows the leaderboard for the found hash", async () => {
        await using harness = await createHarness();
        const menu = harness.container.resolve(
            ViewBeatmapLeaderboardContextMenu,
        );
        const interaction = createInteraction();

        harness.lookup.getBeatmapIdFromMessage.mockReturnValue(123);
        harness.lookup.getBeatmapHash.mockResolvedValue("abc123");

        await menu.run(createFakeHandlerContext(interaction, "en"));

        expect(
            harness.presenter.showLeaderboard,
        ).toHaveBeenCalledExactlyOnceWith(interaction, "abc123");
        expect(harness.responder.reply).not.toHaveBeenCalled();
    });

    it("propagates a failure to show the leaderboard", async () => {
        await using harness = await createHarness();
        const menu = harness.container.resolve(
            ViewBeatmapLeaderboardContextMenu,
        );
        const failure = new Error("display failed");

        harness.lookup.getBeatmapIdFromMessage.mockReturnValue(123);
        harness.lookup.getBeatmapHash.mockResolvedValue("abc123");
        harness.presenter.showLeaderboard.mockRejectedValue(failure);

        await expect(
            menu.run(createFakeHandlerContext(createInteraction(), "en")),
        ).rejects.toBe(failure);
    });
});
