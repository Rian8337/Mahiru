import { Constants } from "@core/Constants";
import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import type { IDiscordGateway } from "@discord/IDiscordGateway";
import type { IUserBindRepository } from "@repositories/IUserBindRepository";
import type { IConfigService } from "@services/config/IConfigService";
import type { IDroidAccountLookupService } from "@services/droid/IDroidAccountLookupService";
import { inject } from "@dependencies/inject";
import {
    AccountRebindRejection,
    type AccountRebindRequest,
    type AccountRebindResult,
    type IAccountRebindService,
} from "./IAccountRebindService";

/**
 * An `IAccountRebindService` whose tickets are assigned to the staff who verify
 * accounts.
 */
@Injectable(dependencyTokens.accountRebindService)
export class AccountRebindService implements IAccountRebindService {
    constructor(
        @inject(dependencyTokens.droidAccountLookupService)
        private readonly accountLookup: IDroidAccountLookupService,
        @inject(dependencyTokens.userBindRepository)
        private readonly userBindRepository: IUserBindRepository,
        @inject(dependencyTokens.discordGateway)
        private readonly gateway: IDiscordGateway,
        @inject(dependencyTokens.config)
        private readonly config: IConfigService,
    ) {}

    async prepareTicket({
        userId,
        username,
        email,
        reason,
    }: AccountRebindRequest): Promise<AccountRebindResult> {
        const account = await this.accountLookup.findByUsername(username);

        if (!account) {
            return { rejection: AccountRebindRejection.PlayerNotFound };
        }

        if (account.email !== email) {
            return { rejection: AccountRebindRejection.IncorrectEmail };
        }

        const boundUserId = await this.userBindRepository.findDiscordIdByUid(
            account.id,
        );

        if (!boundUserId) {
            return { rejection: AccountRebindRejection.AccountNotBound };
        }

        if (boundUserId === userId) {
            return { rejection: AccountRebindRejection.AlreadyBoundToUser };
        }

        return {
            ticket: {
                title: `osu!droid Account Rebind (${account.id.toString()})`,
                description: `I would like to request an osu!droid account rebind with uid ${account.id.toString()} with the following reason:\n\n${reason}`,
                assigneeIds: await this.gateway.getRoleMemberIds(
                    Constants.mainServer,
                    this.config.verifyPerm[2],
                ),
            },
        };
    }
}
