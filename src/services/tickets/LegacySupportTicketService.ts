import { SupportTicket } from "@database/utils/aliceDb/SupportTicket";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { Language } from "@localization/base/Language";
import type { OperationResult } from "@structures/core/OperationResult";
import type { Snowflake } from "discord.js";
import type { ISupportTicketService } from "./ISupportTicketService";

// A transitional adapter over `SupportTicket.create`, which will be replaced
// once ticket creation moves out of the legacy `SupportTicket` class.
@Injectable(dependencyTokens.supportTicketService)
export class LegacySupportTicketService implements ISupportTicketService {
    create(
        authorId: Snowflake,
        title: string,
        description: string,
        language: Language,
    ): Promise<OperationResult> {
        return SupportTicket.create(
            authorId,
            title,
            description,
            undefined,
            undefined,
            language,
        );
    }
}
