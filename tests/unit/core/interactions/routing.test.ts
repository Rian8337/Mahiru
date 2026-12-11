import {
    buildSubcommandKey,
    resolveCustomIdRoute,
} from "@core/interactions/routing";
import { describe, expect, it } from "vitest";

describe("resolveCustomIdRoute", () => {
    it("returns a custom id without arguments as it is", () => {
        expect(resolveCustomIdRoute("createSupportTicket")).toBe(
            "createSupportTicket",
        );
    });

    it("drops everything after the first #", () => {
        expect(resolveCustomIdRoute("x#a#b")).toBe("x");
    });

    it("returns an empty route for a custom id that starts with #", () => {
        expect(resolveCustomIdRoute("#a")).toBe("");
    });
});

describe("buildSubcommandKey", () => {
    it("joins the command, group and subcommand with dashes", () => {
        expect(buildSubcommandKey("pool", "leaderboard", "view")).toBe(
            "pool-leaderboard-view",
        );
    });

    it("leaves out a missing group", () => {
        expect(buildSubcommandKey("pool", null, "view")).toBe("pool-view");
    });

    it("builds a group key when there is no subcommand", () => {
        expect(buildSubcommandKey("pool", "leaderboard", null)).toBe(
            "pool-leaderboard",
        );
    });

    it("builds the command name when there is neither group nor subcommand", () => {
        expect(buildSubcommandKey("pool", null, null)).toBe("pool");
    });
});
