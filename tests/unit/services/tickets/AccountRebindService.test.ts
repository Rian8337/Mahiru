import { Constants } from "@core/Constants";
import { AccountRebindService } from "@services/tickets/AccountRebindService";
import { AccountRebindRejection } from "@services/tickets/IAccountRebindService";
import {
    createFakeDiscordGateway,
    createFakeDroidAccountLookupService,
    createFakeUserBindRepository,
} from "@test/fakes";
import { testConfig } from "@test/setup/testConfig";
import { describe, expect, it } from "vitest";

describe("AccountRebindService", () => {
    const account = { id: 51076, email: "a@b.c" };
    const request = {
        userId: "user",
        username: "name",
        email: "a@b.c",
        reason: "New Discord account",
    };

    function createService() {
        const accounts = createFakeDroidAccountLookupService();
        const binds = createFakeUserBindRepository();
        const gateway = createFakeDiscordGateway();

        accounts.findByUsername.mockResolvedValue(account);
        binds.findDiscordIdByUid.mockResolvedValue("user-2");
        gateway.getRoleMemberIds.mockResolvedValue(["staff-1", "staff-2"]);

        return {
            accounts,
            binds,
            gateway,
            service: new AccountRebindService(
                accounts,
                binds,
                gateway,
                testConfig,
            ),
        };
    }

    it.each([
        [
            "the player does not exist",
            null,
            "user-2",
            AccountRebindRejection.PlayerNotFound,
        ],
        [
            "the email is wrong",
            { id: 51076, email: "other" },
            "user-2",
            AccountRebindRejection.IncorrectEmail,
        ],
        [
            "the account is not bound",
            account,
            null,
            AccountRebindRejection.AccountNotBound,
        ],
        [
            "the account is bound to the user",
            account,
            "user",
            AccountRebindRejection.AlreadyBoundToUser,
        ],
    ])("rejects when %s", async (_, found, boundTo, rejection) => {
        const { service, accounts, binds } = createService();

        accounts.findByUsername.mockResolvedValue(found);
        binds.findDiscordIdByUid.mockResolvedValue(boundTo);

        expect(await service.prepareTicket(request)).toEqual({ rejection });
    });

    it("looks up the account by username and the bind by UID", async () => {
        const { service, accounts, binds } = createService();

        await service.prepareTicket(request);

        expect(accounts.findByUsername).toHaveBeenCalledExactlyOnceWith("name");
        expect(binds.findDiscordIdByUid).toHaveBeenCalledExactlyOnceWith(51076);
    });

    it("prepares a ticket assigned to the members of the staff role", async () => {
        const { service, gateway } = createService();

        expect(await service.prepareTicket(request)).toEqual({
            ticket: {
                title: "osu!droid Account Rebind (51076)",
                description:
                    "I would like to request an osu!droid account rebind with uid 51076 with the following reason:\n\nNew Discord account",
                assigneeIds: ["staff-1", "staff-2"],
            },
        });
        expect(gateway.getRoleMemberIds).toHaveBeenCalledExactlyOnceWith(
            Constants.mainServer,
            testConfig.verifyPerm[2],
        );
    });
});
