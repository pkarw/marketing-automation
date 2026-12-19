import { randomUUID } from "node:crypto";
import { LockMode } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { deferAfterTransactionCommit } from "@open-mercato/shared/lib/db/afterCommit";
import { MarketingLoyaltyAccount, MarketingLoyaltyConfig, MarketingLoyaltyLedger, MarketingLoyaltyRedemption, MarketingLoyaltyReward, MarketingLoyaltyTier, MarketingReferralRedemption, } from "../data/entities.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { readCapabilities } from "./capabilities.js";
import { clawbackPoints, decideTierChange, isSelfReferral, nextTier, partialReturnKeepsReferral, pointsForOrder, resolveTier, type EarnRule, type LoyaltyTier, } from "./engine/loyalty.js";
import { issuePromotionCoupon } from "./coupons.js";
import { ensureReferralCode } from "./referrals.js";
import { markPrimarySticky, withMarketingXactLock, withPrimaryRead } from "./concurrency.js";
export type LoyaltyScope = {
    tenantId: string;
    organizationId: string;
};
const DEFAULT_RULES: EarnRule[] = [
    { kind: 'order', enabled: true, pointsPerUnit: 1, unitAmount: 10, pendingDays: 14 },
    { kind: 'account', enabled: true, flatPoints: 50 },
    { kind: 'quiz', enabled: true, flatPoints: 30 },
];
export async function loadOrCreateLoyaltyConfig(em: EntityManager, scope: LoyaltyScope) {
    let config = await findOneWithDecryption(em, MarketingLoyaltyConfig, { ...scope, salesChannelId: null }, undefined, scope);
    if (!config) {
        config = em.create(MarketingLoyaltyConfig, {
            id: randomUUID(),
            ...scope,
            status: 'draft',
            currencyNames: { en: 'Points', pl: 'Punkty', de: 'Punkte', es: 'Puntos', ko: '포인트' },
            earnRules: DEFAULT_RULES,
            referralConfig: {
                selfBlock: true,
                minOrder: 150,
                holdDays: 14,
                monthlyCap: 10,
                friendPromotionId: null,
                ambassadorPromotionId: null,
                ambassadorPoints: 300,
            },
        });
        em.persist(config);
        await em.flush();
        const defaults = [
            { key: 'bronze', name: 'Bronze', threshold: '0', pointsMultiplier: '1', sortOrder: 0 },
            { key: 'silver', name: 'Silver', threshold: '1000', pointsMultiplier: '1.25', sortOrder: 1 },
            { key: 'gold', name: 'Gold', threshold: '3500', pointsMultiplier: '1.5', sortOrder: 2 },
        ];
        for (const tier of defaults) {
            em.persist(em.create(MarketingLoyaltyTier, { ...scope, configId: config.id, ...tier }));
        }
        await em.flush();
    }
    return config;
}
export async function loadLoyaltyBundle(em: EntityManager, scope: LoyaltyScope) {
    const config = await loadOrCreateLoyaltyConfig(em, scope);
    const tiers = await findWithDecryption(em, MarketingLoyaltyTier, { ...scope, configId: config.id }, { orderBy: { sortOrder: 'ASC' } }, scope);
    const rewards = await findWithDecryption(em, MarketingLoyaltyReward, { ...scope, configId: config.id }, undefined, scope);
    return { config, tiers, rewards };
}
async function ensureAccount(em: EntityManager, scope: LoyaltyScope, subjectEntityId: string, lock = false) {
    const options = lock ? { lockMode: LockMode.PESSIMISTIC_WRITE } : undefined;
    let account = await findOneWithDecryption(em, MarketingLoyaltyAccount, { ...scope, subjectEntityId }, options, scope);
    if (!account) {
        account = em.create(MarketingLoyaltyAccount, { ...scope, subjectEntityId });
        em.persist(account);
        await em.flush();
    }
    return account;
}
function loyaltyLockKey(scope: LoyaltyScope, subjectEntityId: string): string {
    return `loyalty:${scope.tenantId}:${scope.organizationId}:${subjectEntityId}`;
}
async function appendLedger(em: EntityManager, scope: LoyaltyScope, account: MarketingLoyaltyAccount, input: {
    delta: number;
    kind: string;
    status?: 'pending' | 'available';
    reason?: string | null;
    orderId?: string | null;
    actorUserId?: string | null;
    availableAt?: Date | null;
}) {
    if (input.orderId) {
        const existing = await findOneWithDecryption(em, MarketingLoyaltyLedger, { ...scope, orderId: input.orderId, kind: input.kind }, undefined, scope);
        if (existing)
            return existing;
    }
    const pending = input.status === 'pending';
    if (pending)
        account.pendingPoints += input.delta;
    else
        account.availablePoints += input.delta;
    if (input.delta > 0)
        account.lifetimePoints += input.delta;
    const row = em.create(MarketingLoyaltyLedger, {
        ...scope,
        accountId: account.id,
        subjectEntityId: account.subjectEntityId,
        delta: input.delta,
        balanceAfter: account.availablePoints,
        kind: input.kind,
        status: pending ? 'pending' : 'available',
        reason: input.reason ?? null,
        orderId: input.orderId ?? null,
        actorUserId: input.actorUserId ?? null,
        availableAt: input.availableAt ?? null,
    });
    em.persist(row);
    await em.flush();
    return row;
}
export async function accrueOrderPoints(em: EntityManager, scope: LoyaltyScope, input: {
    subjectEntityId: string;
    orderId: string;
    paidAmount: number;
    now: Date;
}) {
    return withPrimaryRead(() => withMarketingXactLock(em, loyaltyLockKey(scope, input.subjectEntityId), async (tx) => {
        const { config, tiers } = await loadLoyaltyBundle(tx, scope);
        if (config.status !== 'active')
            return null;
        const account = await ensureAccount(tx, scope, input.subjectEntityId, true);
        const rule = ((config.earnRules ?? []) as EarnRule[]).find((item) => item.kind === 'order') ?? DEFAULT_RULES[0];
        const tier = tiers.find((row) => row.key === account.tierKey);
        const multiplier = Number(tier?.pointsMultiplier ?? 1);
        const points = pointsForOrder(input.paidAmount, rule, multiplier);
        if (points <= 0)
            return null;
        const pendingDays = rule.pendingDays ?? 0;
        await appendLedger(tx, scope, account, {
            delta: points,
            kind: 'order_earn',
            status: pendingDays > 0 ? 'pending' : 'available',
            orderId: input.orderId,
            availableAt: pendingDays > 0 ? new Date(input.now.getTime() + pendingDays * 86400000) : input.now,
            reason: 'order',
        });
        account.qualifyingSpend = String(Number(account.qualifyingSpend) + input.paidAmount);
        await refreshTier(tx, scope, account, config, tiers, input.now);
        await tx.flush();
        await deferAfterTransactionCommit(tx, async () => {
            markPrimarySticky();
        });
        return account;
    }));
}
export async function clawbackOrderPoints(em: EntityManager, scope: LoyaltyScope, input: {
    subjectEntityId: string;
    orderId: string;
    originalPaid: number;
    remainingPaid: number;
    now: Date;
}) {
    return withPrimaryRead(() => withMarketingXactLock(em, loyaltyLockKey(scope, input.subjectEntityId), async (tx) => {
        const earned = await findOneWithDecryption(tx, MarketingLoyaltyLedger, { ...scope, orderId: input.orderId, kind: 'order_earn' }, undefined, scope);
        if (!earned)
            return null;
        const account = await ensureAccount(tx, scope, input.subjectEntityId, true);
        const claw = clawbackPoints(Math.max(0, earned.delta), input.originalPaid, input.remainingPaid);
        if (claw <= 0)
            return account;
        await appendLedger(tx, scope, account, {
            delta: -claw,
            kind: input.remainingPaid <= 0 ? 'order_return' : 'order_partial_return',
            orderId: input.orderId,
            reason: 'return',
        });
        account.qualifyingSpend = String(Math.max(0, Number(account.qualifyingSpend) - (input.originalPaid - input.remainingPaid)));
        const { config, tiers } = await loadLoyaltyBundle(tx, scope);
        await refreshTier(tx, scope, account, config, tiers, input.now);
        await tx.flush();
        await deferAfterTransactionCommit(tx, async () => {
            markPrimarySticky();
        });
        return account;
    }));
}
async function refreshTier(em: EntityManager, scope: LoyaltyScope, account: MarketingLoyaltyAccount, config: MarketingLoyaltyConfig, tiers: MarketingLoyaltyTier[], now: Date) {
    const ladder: LoyaltyTier[] = tiers.map((tier) => ({
        key: tier.key,
        threshold: Number(tier.threshold),
        multiplier: Number(tier.pointsMultiplier),
        customerGroupId: tier.customerGroupId ?? null,
    }));
    const metric = config.qualification === 'points' ? account.lifetimePoints : Number(account.qualifyingSpend);
    const proposed = resolveTier(metric, ladder);
    if (!proposed)
        return;
    const decision = decideTierChange({
        currentKey: account.tierKey,
        proposedKey: proposed.key,
        lockedManual: account.tierLockedManual,
        protectManual: config.protectManualTiers,
        gracePeriodDays: config.gracePeriodDays,
        now,
        atRiskUntil: account.tierAtRiskUntil ?? null,
    });
    account.tierAtRiskUntil = decision.graceUntil;
    if (decision.nextKey !== account.tierKey) {
        account.tierKey = decision.nextKey;
        const next = tiers.find((tier) => tier.key === decision.nextKey);
        if (next?.customerGroupId)
            await syncCustomerGroup(em, scope, account.subjectEntityId, next.customerGroupId);
    }
}
async function syncCustomerGroup(em: EntityManager, scope: LoyaltyScope, customerId: string, groupId: string) {
    const capabilities = await readCapabilities(em);
    if (!capabilities.customer_groups)
        return;
    try {
        const { CustomerGroup, CustomerGroupMembership, bindAuthorizedMembershipUpdate } = await import("@open-mercato/core/modules/customer_groups/data/entities");
        const group = await findOneWithDecryption(em, CustomerGroup, { id: groupId, tenantId: scope.tenantId, organizationId: scope.organizationId }, undefined, scope);
        if (!group)
            return;
        let membership = await findOneWithDecryption(em, CustomerGroupMembership, { tenantId: scope.tenantId, organizationId: scope.organizationId, customerId, deletedAt: null }, undefined, scope);
        if (!membership) {
            membership = em.create(CustomerGroupMembership, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                groupId,
                customerId,
                source: 'rule',
            });
        }
        else if (membership.groupId !== groupId) {
            await bindAuthorizedMembershipUpdate(membership, {
                id: membership.id,
                groupId: membership.groupId,
                customerId: membership.customerId,
            });
            membership.groupId = groupId;
        }
        em.persist(membership);
        await em.flush();
    }
    catch {
        // Authorized path unavailable: leave the marketing tier in place and skip ERP sync.
    }
}
export async function redeemReward(em: EntityManager, scope: LoyaltyScope, input: {
    subjectEntityId: string;
    rewardId: string;
    now: Date;
}) {
    return withPrimaryRead(() => withMarketingXactLock(em, loyaltyLockKey(scope, input.subjectEntityId), async (tx) => {
        const reward = await findOneWithDecryption(tx, MarketingLoyaltyReward, { id: input.rewardId, ...scope, status: 'active' }, undefined, scope);
        if (!reward)
            return { error: 'reward_missing' as const };
        const account = await ensureAccount(tx, scope, input.subjectEntityId, true);
        if (account.availablePoints < reward.pointsCost)
            return { error: 'insufficient_points' as const };
        await appendLedger(tx, scope, account, {
            delta: -reward.pointsCost,
            kind: 'redeem',
            reason: reward.name,
        });
        const issued = await issuePromotionCoupon(tx, scope, {
            promotionId: reward.promotionId ?? null,
            prefix: 'LOY',
            randomLength: 8,
            expiresInMinutes: reward.validityDays * 24 * 60,
            maxUsesPerCustomer: 1,
            dedupe: false,
            campaignId: reward.id,
            runId: null,
            contactId: input.subjectEntityId,
            now: input.now,
        }, null);
        const code = 'code' in issued ? issued.code : null;
        const redemption = tx.create(MarketingLoyaltyRedemption, {
            ...scope,
            accountId: account.id,
            subjectEntityId: input.subjectEntityId,
            rewardId: reward.id,
            pointsSpent: reward.pointsCost,
            couponCode: code,
            expiresAt: 'expiresAt' in issued ? issued.expiresAt : null,
            status: 'issued',
        });
        tx.persist(redemption);
        await tx.flush();
        await deferAfterTransactionCommit(tx, async () => {
            markPrimarySticky();
        });
        return { redemption, account, code };
    }));
}
export async function adjustPoints(em: EntityManager, scope: LoyaltyScope, input: {
    subjectEntityId: string;
    delta: number;
    reason: string;
    actorUserId: string;
}) {
    if (input.reason.trim().length < 5)
        return { error: 'reason_required' as const };
    return withMarketingXactLock(em, loyaltyLockKey(scope, input.subjectEntityId), async (tx) => {
        const account = await ensureAccount(tx, scope, input.subjectEntityId, true);
        await appendLedger(tx, scope, account, {
            delta: input.delta,
            kind: 'manual_adjust',
            reason: input.reason.trim(),
            actorUserId: input.actorUserId,
        });
        markPrimarySticky();
        return { account };
    });
}
export async function customerLoyaltySummary(em: EntityManager, scope: LoyaltyScope, subjectEntityId: string) {
    const { config, tiers, rewards } = await loadLoyaltyBundle(em, scope);
    const account = await ensureAccount(em, scope, subjectEntityId);
    const ledger = await findWithDecryption(em, MarketingLoyaltyLedger, { ...scope, subjectEntityId }, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope);
    const redemptions = await findWithDecryption(em, MarketingLoyaltyRedemption, { ...scope, subjectEntityId }, { orderBy: { createdAt: 'DESC' }, limit: 20 }, scope);
    const referral = await ensureReferralCode(em, scope, subjectEntityId).catch(() => null);
    const ladder: LoyaltyTier[] = tiers.map((tier) => ({
        key: tier.key,
        threshold: Number(tier.threshold),
        multiplier: Number(tier.pointsMultiplier),
        customerGroupId: tier.customerGroupId ?? null,
    }));
    const upcoming = nextTier(account.tierKey, ladder);
    const metric = config.qualification === 'points' ? account.lifetimePoints : Number(account.qualifyingSpend);
    return {
        config: {
            status: config.status,
            currencyNames: config.currencyNames,
            referralConfig: config.referralConfig,
        },
        account: {
            availablePoints: account.availablePoints,
            pendingPoints: account.pendingPoints,
            lifetimePoints: account.lifetimePoints,
            tierKey: account.tierKey,
            tierLockedManual: account.tierLockedManual,
            tierAtRiskUntil: account.tierAtRiskUntil?.toISOString() ?? null,
            qualifyingSpend: account.qualifyingSpend,
        },
        tiers: tiers.map((tier) => ({
            key: tier.key,
            name: tier.name,
            threshold: tier.threshold,
            pointsMultiplier: tier.pointsMultiplier,
            customerGroupId: tier.customerGroupId ?? null,
        })),
        rewards: rewards.map((reward) => ({
            id: reward.id,
            name: reward.name,
            pointsCost: reward.pointsCost,
            promotionId: reward.promotionId ?? null,
            validityDays: reward.validityDays,
            status: reward.status,
        })),
        nextTier: upcoming,
        progress: upcoming ? Math.min(100, Math.round((metric / upcoming.threshold) * 100)) : 100,
        ledger: ledger.map((row) => ({
            id: row.id,
            delta: row.delta,
            kind: row.kind,
            status: row.status,
            reason: row.reason ?? null,
            createdAt: row.createdAt.toISOString(),
        })),
        redemptions: redemptions.map((row) => ({
            id: row.id,
            couponCode: row.couponCode ?? null,
            status: row.status,
            expiresAt: row.expiresAt?.toISOString() ?? null,
        })),
        referralCode: referral,
    };
}
export async function applyReferralGuards(em: EntityManager, scope: LoyaltyScope, redemption: MarketingReferralRedemption, input: {
    referrerEmail?: string | null;
    referredEmail?: string | null;
    paidAmount: number;
    remainingPaid?: number;
    cancelled?: boolean;
    now: Date;
}) {
    const config = await loadOrCreateLoyaltyConfig(em, scope);
    const referral = config.referralConfig ?? {};
    if (isSelfReferral({
        referrerEmail: input.referrerEmail,
        referredEmail: input.referredEmail,
        referrerId: redemption.referrerEntityId,
        referredId: redemption.referredEntityId,
    })) {
        redemption.rewardStatus = 'rejected_fraud';
        redemption.fraudReason = 'self_referral';
        await em.flush();
        return redemption;
    }
    const minOrder = Number(referral.minOrder ?? 150);
    const remaining = input.remainingPaid ?? input.paidAmount;
    if (input.cancelled || !partialReturnKeepsReferral(remaining, minOrder)) {
        redemption.rewardStatus = 'clawed_back';
        await em.flush();
        return redemption;
    }
    const holdDays = Number(referral.holdDays ?? 14);
    redemption.holdUntil = new Date(input.now.getTime() + holdDays * 86400000);
    redemption.rewardStatus = 'held';
    await em.flush();
    return redemption;
}
