import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingReferralCode, MarketingReferralRedemption } from "../data/entities.js";
import { claimReferral, ensureReferralCode, loadReferralUrlTemplate } from "../lib/referrals.js";
import { referralUrlFor } from "../lib/engine/referral-code.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const issueSchema = z.object({ customerId: z.string().uuid() });
const issueCode: CommandHandler<Record<string, unknown>, {
    customerId: string;
    code: string;
    url: string | null;
}> = {
    id: 'marketing_automation.referrals.issue',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = issueSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload('customerId is required');
        return withMarketingCommandWrite(ctx, async (em) => {
            const customer = await findOneWithDecryption(em, CustomerEntity, { id: parsed.data.customerId, ...scope, deletedAt: null }, undefined, scope);
            if (!customer)
                throw new CrudHttpError(404, { error: 'Not found' });
            const code = await ensureReferralCode(em, scope, customer.id);
            const template = await loadReferralUrlTemplate(ctx.container, scope);
            return { customerId: customer.id, code, url: referralUrlFor(template, code) };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingReferralCode, { ...scope, referrerEntityId: result.customerId, deletedAt: null }, undefined, scope);
        return row ? { id: row.id, ...scope, code: row.code, referrerEntityId: row.referrerEntityId } : { id: result.customerId, ...scope, code: result.code };
    },
    async buildLog({ snapshots, result }) {
        const after = snapshots.after as {
            id: string;
            tenantId: string;
            organizationId: string;
        } | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.referrals.issue',
            actionFallback: 'Issue referral code',
            resourceKind: 'marketing_automation.referral_code',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after, result },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                id: string;
                tenantId: string;
                organizationId: string;
            };
        }>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingReferralCode, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            // Codes stay issued: a replaced or retired code would break every message that already printed it.
            void row;
        });
    },
    async redo({ input, ctx }) {
        return issueCode.execute(input, ctx);
    },
};
const claimSchema = z.object({
    code: z.string().trim().min(1).max(40),
    customerId: z.string().uuid(),
});
const claim: CommandHandler<Record<string, unknown>, {
    claimed: true;
}> = {
    id: 'marketing_automation.referrals.claim',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = claimSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const customer = await findOneWithDecryption(em, CustomerEntity, { id: parsed.data.customerId, ...scope, deletedAt: null }, undefined, scope);
            if (!customer)
                throw new CrudHttpError(404, { error: 'Not found' });
            const outcome = await claimReferral(em, scope, { code: parsed.data.code, referredEntityId: customer.id });
            if (outcome.status === 'claimed')
                return { claimed: true as const };
            const status = outcome.status === 'unknown_code' ? 404 : 409;
            throw new CrudHttpError(status, { claimed: false, code: `marketing_automation.referral.${outcome.status}` });
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const customerId = typeof raw.customerId === 'string' ? raw.customerId : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingReferralRedemption, { ...scope, referredEntityId: customerId }, undefined, scope);
        return row ? { id: row.id, ...scope, status: row.status, referredEntityId: row.referredEntityId } : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as {
            id: string;
        } | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.referrals.claim',
            actionFallback: 'Claim referral code',
            resourceKind: 'marketing_automation.referral_redemption',
            resourceId: after?.id ?? String(input.customerId ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                id: string;
                tenantId: string;
                organizationId: string;
                status: string;
            };
        }>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingReferralRedemption, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row || row.status === 'converted')
                return;
            em.remove(row);
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return claim.execute(input, ctx);
    },
};
registerCommand(issueCode);
registerCommand(claim);
