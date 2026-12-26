import type { Bot } from "@core/Bot";
import { DiscordGateway, type GatewayClient } from "@discord/DiscordGateway";
import {
    createFakeGuild,
    createFakeMember,
    createFakeRole,
    createFakeUser,
} from "@test/fakes";
import { describe, expect, expectTypeOf, it, vi } from "vitest";

describe("DiscordGateway", () => {
    const guilds = {
        fetch: vi.fn(async (_id: string) => createFakeGuild()),
    };

    function createGatewayWithGuild(guild = createFakeGuild()) {
        const fetch = vi.fn(async (_id: string) => guild);

        return {
            fetch,
            gateway: new DiscordGateway({
                ws: { ping: 0 },
                emit: vi.fn(),
                guilds: { fetch },
            }),
        };
    }

    // Checked by `pnpm type-check`. This does nothing when the tests run.
    it("accepts the real client", () => {
        expectTypeOf<Bot>().toExtend<GatewayClient>();
    });

    it("returns the absolute websocket ping", () => {
        const gateway = new DiscordGateway({
            ws: { ping: -5 },
            emit: vi.fn(),
            guilds,
        });

        expect(gateway.getWebSocketPing()).toBe(5);
    });

    it("reports Error values as they are", () => {
        const emit = vi.fn();
        const gateway = new DiscordGateway({ ws: { ping: 0 }, emit, guilds });
        const error = new Error("failed");

        gateway.reportError(error);

        expect(emit).toHaveBeenCalledExactlyOnceWith("error", error);
    });

    it("reports non-Error values as Error", () => {
        const emit = vi.fn();
        const gateway = new DiscordGateway({ ws: { ping: 0 }, emit, guilds });

        gateway.reportError("failed");

        expect(emit).toHaveBeenCalledExactlyOnceWith(
            "error",
            new Error("failed"),
        );
        expect(emit.mock.calls[0][1]).toBeInstanceOf(Error);
    });

    it("returns the IDs of a role's members", async () => {
        const role = createFakeRole({
            id: "staff",
            members: ["one", "two"].map((id) =>
                createFakeMember({ user: createFakeUser({ id }) }),
            ),
        });
        const { gateway, fetch } = createGatewayWithGuild(
            createFakeGuild({ roles: [role] }),
        );

        await expect(
            gateway.getRoleMemberIds("guild", "staff"),
        ).resolves.toEqual(["one", "two"]);
        expect(fetch).toHaveBeenCalledExactlyOnceWith("guild");
    });

    it("returns no members for a role that does not exist", async () => {
        const { gateway } = createGatewayWithGuild();

        await expect(
            gateway.getRoleMemberIds("guild", "staff"),
        ).resolves.toEqual([]);
    });

    it("returns no members when the role cannot be fetched", async () => {
        const guild = createFakeGuild();

        vi.mocked(guild.roles.fetch).mockRejectedValue(new Error("failed"));

        const { gateway } = createGatewayWithGuild(guild);

        await expect(
            gateway.getRoleMemberIds("guild", "staff"),
        ).resolves.toEqual([]);
    });

    it("rejects when the guild cannot be fetched", async () => {
        const { gateway, fetch } = createGatewayWithGuild();

        fetch.mockRejectedValue(new Error("no guild"));

        await expect(
            gateway.getRoleMemberIds("guild", "staff"),
        ).rejects.toThrow("no guild");
    });
});
