import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";
import { MongoServerError, type Db } from "mongodb";
import { inject } from "@dependencies/inject";
import type { ISupportTicketPresetRepository } from "./ISupportTicketPresetRepository";

// The code of the MongoDB error for a regular expression that it cannot compile.
const invalidRegexCode = 51091;

/**
 * An `ISupportTicketPresetRepository` over the `supportticketpreset` collection
 * of Alice DB.
 */
@Injectable(dependencyTokens.supportTicketPresetRepository)
export class SupportTicketPresetRepository implements ISupportTicketPresetRepository {
    constructor(
        @inject(dependencyTokens.aliceDb) private readonly aliceDb: Db,
    ) {}

    findById(id: number): Promise<DatabaseSupportTicketPreset | null> {
        return this.collection.findOne({ id });
    }

    findByName(name: string): Promise<DatabaseSupportTicketPreset | null> {
        return this.collection.findOne({ name });
    }

    listPresets(): Promise<DatabaseSupportTicketPreset[]> {
        return this.collection.find().toArray();
    }

    async searchNames(pattern: string): Promise<string[]> {
        let name: RegExp;

        try {
            name = new RegExp(pattern, "i");
        } catch {
            return [];
        }

        try {
            // 25 is the most choices that Discord accepts for an autocomplete.
            const presets = await this.collection
                .find({ name })
                .limit(25)
                .toArray();

            return presets.map((preset) => preset.name);
        } catch (error) {
            // MongoDB rejects some patterns that JavaScript accepts, like `[]`.
            if (
                error instanceof MongoServerError &&
                error.code === invalidRegexCode
            ) {
                return [];
            }

            throw error;
        }
    }

    private get collection() {
        return this.aliceDb.collection<DatabaseSupportTicketPreset>(
            "supportticketpreset",
        );
    }
}
