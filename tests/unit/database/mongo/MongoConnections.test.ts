import { MongoConnections } from "@database/mongo/MongoConnections";
import { testEnvironment } from "@test/setup/testConfig";
import { describe, expect, it } from "vitest";

describe("MongoConnections.buildUris", () => {
    it("builds the production connection strings from the database keys", () => {
        expect(MongoConnections.buildUris(testEnvironment)).toEqual({
            aliceUri:
                "mongodb+srv://alice-db-key@alicedb-hoexz.gcp.mongodb.net/test?retryWrites=true&w=majority",
            elainaUri:
                "mongodb://elaina-db-key@elainadb-shard-00-00-r6qx3.mongodb.net:27017,elainadb-shard-00-01-r6qx3.mongodb.net:27017,elainadb-shard-00-02-r6qx3.mongodb.net:27017/test?ssl=true&replicaSet=ElainaDB-shard-0&authSource=admin&retryWrites=true",
        });
    });
});
