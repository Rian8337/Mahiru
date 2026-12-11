import type { MongoConnections } from "@database/mongo/MongoConnections";
import type { Db } from "mongodb";
import { AliceDBCollection } from "./AliceDBCollection";
import { ElainaDBCollection } from "./ElainaDBCollection";

/**
 * A manager for database.
 */
export abstract class DatabaseManager {
    /**
     * Manager for Elaina DB.
     */
    static elainaDb: {
        /**
         * The instance of the database.
         */
        instance: Db;

        /**
         * The collections from Elaina DB.
         */
        collections: ElainaDBCollection;
    };

    /**
     * Manager for Alice DB.
     */
    static aliceDb: {
        /**
         * The instance of the database.
         */
        instance: Db;

        /**
         * The collections from Alice DB.
         */
        collections: AliceDBCollection;
    };

    /**
     * Points the manager at the given connections.
     *
     * @param connections The connections to build the databases over.
     */
    static use(connections: Pick<MongoConnections, "aliceDb" | "elainaDb">) {
        this.elainaDb = {
            instance: connections.elainaDb,
            collections: new ElainaDBCollection(connections.elainaDb),
        };

        this.aliceDb = {
            instance: connections.aliceDb,
            collections: new AliceDBCollection(connections.aliceDb),
        };
    }
}
