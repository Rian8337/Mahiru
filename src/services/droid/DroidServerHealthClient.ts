import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import { DroidAPIRequestBuilder } from "@rian8337/osu-base";
import type { IDroidServerHealthClient } from "./IDroidServerHealthClient";

/**
 * An `IDroidServerHealthClient` that requests the server's time endpoint, which needs no API key.
 */
@Injectable(dependencyTokens.droidServerHealthClient)
export class DroidServerHealthClient implements IDroidServerHealthClient {
    async ping(): Promise<void> {
        await new DroidAPIRequestBuilder()
            .setRequireAPIkey(false)
            .setEndpoint("time.php")
            .sendRequest();
    }
}
