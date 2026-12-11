import { PingService } from "@services/ping/PingService";
import { createFakeDiscordGateway } from "@test/fakes";
import { HelperFunctions } from "@utils/helpers/HelperFunctions";
import { describe, expect, it, vi } from "vitest";

describe("PingService", () => {
    type Backend = "droidServer" | "elainaDb" | "aliceDb";

    // The fake collaborators note which backend they were asked to ping, so
    // that a timing can be handed to the backend that is being measured, in
    // whatever order the service measures them.
    function createService() {
        let lastPinged: Backend | undefined;

        const ping = (backend: Backend) =>
            vi.fn(async (): Promise<void> => {
                lastPinged = backend;
            });

        const databaseHealth = {
            pingElainaDb: ping("elainaDb"),
            pingAliceDb: ping("aliceDb"),
        };
        const droidServer = { ping: ping("droidServer") };
        const gateway = createFakeDiscordGateway();

        return {
            databaseHealth,
            droidServer,
            gateway,
            service: new PingService(databaseHealth, droidServer, gateway),
            getLastPinged: () => lastPinged,
        };
    }

    // Makes the measurement of a backend return the timing given for it. The
    // measured function is started, as the real one does, and the backend it
    // pinged is read right after it started, because the fakes note it
    // synchronously.
    function mockTimings(
        getLastPinged: () => Backend | undefined,
        timings: Record<Backend, number>,
    ) {
        return vi
            .spyOn(HelperFunctions, "getFunctionExecutionTime")
            .mockImplementation(async (fn) => {
                const running = fn();
                const backend = getLastPinged();

                await running;

                if (backend === undefined) {
                    throw new Error("The measured function pinged no backend.");
                }

                return timings[backend];
            });
    }

    it("returns rounded timings for all three backends", async () => {
        const { service, gateway, getLastPinged } = createService();

        mockTimings(getLastPinged, {
            droidServer: 120.4,
            elainaDb: 30.5,
            aliceDb: 31.49,
        });
        gateway.getWebSocketPing.mockReturnValue(45);

        await expect(service.measureLatencies()).resolves.toEqual({
            discordWs: 45,
            droidServer: 120,
            elainaDb: 31,
            aliceDb: 31,
        });
    });

    it("pings the droid server and both databases", async () => {
        const { service, databaseHealth, droidServer, getLastPinged } =
            createService();

        mockTimings(getLastPinged, { droidServer: 1, elainaDb: 2, aliceDb: 3 });

        await service.measureLatencies();

        expect(droidServer.ping).toHaveBeenCalledTimes(1);
        expect(databaseHealth.pingElainaDb).toHaveBeenCalledTimes(1);
        expect(databaseHealth.pingAliceDb).toHaveBeenCalledTimes(1);
    });

    it("starts all three pings before any of them finishes", async () => {
        const { service, databaseHealth, droidServer } = createService();

        const releases: (() => void)[] = [];
        const pending = () =>
            new Promise<void>((resolve) => releases.push(resolve));

        droidServer.ping.mockImplementation(pending);
        databaseHealth.pingElainaDb.mockImplementation(pending);
        databaseHealth.pingAliceDb.mockImplementation(pending);

        const measuring = service.measureLatencies();

        await vi.waitFor(() => expect(releases).toHaveLength(3));

        releases.forEach((release) => release());

        await expect(measuring).resolves.toEqual({
            discordWs: 0,
            droidServer: expect.any(Number),
            elainaDb: expect.any(Number),
            aliceDb: expect.any(Number),
        });
    });

    it("passes on the failure of a backend", async () => {
        const { service, droidServer } = createService();

        droidServer.ping.mockRejectedValue(new Error("server down"));

        await expect(service.measureLatencies()).rejects.toThrow("server down");
    });
});
