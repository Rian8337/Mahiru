import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { DatabaseSupportTicketPreset } from "@structures/database/aliceDb/DatabaseSupportTicketPreset";
import type { Db } from "mongodb";
import { inject } from "tsyringe";
import type { ISupportTicketPresetRepository } from "./ISupportTicketPresetRepository";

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

        // 25 is the most choices that Discord accepts for an autocomplete.
        const presets = await this.collection
            .find({ name })
            .limit(25)
            .toArray();

        return presets.map((preset) => preset.name);
    }

    private get collection() {
        return this.aliceDb.collection<DatabaseSupportTicketPreset>(
            "supportticketpreset",
        );
    }
}
