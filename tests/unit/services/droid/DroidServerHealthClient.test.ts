import { DroidAPIRequestBuilder, RequestResponse } from "@rian8337/osu-base";
import { DroidServerHealthClient } from "@services/droid/DroidServerHealthClient";
import { describe, expect, it, vi } from "vitest";

describe("DroidServerHealthClient", () => {
    // Replaces the network call, which is the only part that leaves the
    // process, and records the URL of each request builder that sends it.
    function stubSendRequest() {
        const requestedUrls: string[] = [];

        const sendRequest = vi
            .spyOn(DroidAPIRequestBuilder.prototype, "sendRequest")
            .mockImplementation(async function (this: DroidAPIRequestBuilder) {
                requestedUrls.push(this.buildURL());

                return new RequestResponse(new Response(), Buffer.from(""), 1);
            });

        return { sendRequest, requestedUrls };
    }

    it("requests the time endpoint without an API key", async () => {
        const { requestedUrls } = stubSendRequest();

        // With a key set, a URL that does not carry it shows it was not asked for.
        DroidAPIRequestBuilder.setAPIKey("secret-key");

        await new DroidServerHealthClient().ping();

        expect(requestedUrls).toEqual(["https://osudroid.moe/api/time.php?"]);
    });

    it("passes on a failed request", async () => {
        const { sendRequest } = stubSendRequest();

        sendRequest.mockRejectedValue(new Error("unreachable"));

        await expect(new DroidServerHealthClient().ping()).rejects.toThrow(
            "unreachable",
        );
    });
});
