import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingDomainWarmupDailyLog, MarketingDomainWarmupPlan } from "../data/entities.js";
import { DEFAULT_WARMUP, remainingWarmupCapacity, warmupBrakeTripped, warmupLimitForDay, warmupPlanDays, } from "./engine/warmup.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { isUniqueViolation } from "@open-mercato/shared/lib/db/pg-errors";
import { markPrimarySticky, withMarketingXactLock } from "./concurrency.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
function dayKey(now: Date): string {
    return now.toISOString().slice(0, 10);
}
export async function listWarmupPlans(em: EntityManager, scope: Scope) {
    return findWithDecryption(em, MarketingDomainWarmupPlan, scope, { orderBy: { createdAt: 'DESC' } }, scope);
}
export async function createWarmupDraft(em: EntityManager, scope: Scope, input: {
    communicationChannelId: string;
    channelLabel: string;
    startPerDay?: number;
    targetPerDay?: number;
    profile?: 'conservative' | 'standard' | 'custom';
    customRate?: number;
    bounceBrake?: number;
    spamBrake?: number;
    prioritizeEngaged?: boolean;
    salesChannelId?: string | null;
}) {
    const plan = em.create(MarketingDomainWarmupPlan, {
        ...scope,
        communicationChannelId: input.communicationChannelId,
        channelLabel: input.channelLabel,
        startPerDay: input.startPerDay ?? DEFAULT_WARMUP.startPerDay,
        targetPerDay: input.targetPerDay ?? DEFAULT_WARMUP.targetPerDay,
        profile: input.profile ?? DEFAULT_WARMUP.profile,
        customRate: input.customRate != null ? String(input.customRate) : null,
        bounceBrake: String(input.bounceBrake ?? DEFAULT_WARMUP.bounceBrake),
        spamBrake: String(input.spamBrake ?? DEFAULT_WARMUP.spamBrake),
        prioritizeEngaged: input.prioritizeEngaged ?? DEFAULT_WARMUP.prioritizeEngaged,
        salesChannelId: input.salesChannelId ?? null,
        status: 'draft',
    });
    em.persist(plan);
    await em.flush();
    return plan;
}
export async function activateWarmupPlan(em: EntityManager, scope: Scope, planId: string) {
    const plan = await findOneWithDecryption(em, MarketingDomainWarmupPlan, { ...scope, id: planId }, undefined, scope);
    if (!plan)
        return null;
    plan.status = 'active';
    plan.pausedAt = null;
    plan.brakeReason = null;
    await em.flush();
    return plan;
}
export async function pauseWarmupPlan(em: EntityManager, scope: Scope, planId: string) {
    const plan = await findOneWithDecryption(em, MarketingDomainWarmupPlan, { ...scope, id: planId }, undefined, scope);
    if (!plan)
        return null;
    plan.status = 'paused';
    plan.pausedAt = new Date();
    plan.brakeReason = plan.brakeReason ?? 'manual';
    await em.flush();
    return plan;
}
export async function resumeWarmupPlan(em: EntityManager, scope: Scope, planId: string, mode: 'same' | 'step_down') {
    const plan = await findOneWithDecryption(em, MarketingDomainWarmupPlan, { ...scope, id: planId }, undefined, scope);
    if (!plan)
        return null;
    if (mode === 'step_down')
        plan.dayIndex = Math.max(0, plan.dayIndex - 1);
    plan.status = 'active';
    plan.pausedAt = null;
    plan.brakeReason = null;
    await em.flush();
    return plan;
}
export async function warmupDashboard(em: EntityManager, scope: Scope, now: Date) {
    const plans = await listWarmupPlans(em, scope);
    const active = plans.find((plan) => plan.status === 'active' || plan.status === 'paused') ?? plans[0] ?? null;
    const logs = active
        ? await findWithDecryption(em, MarketingDomainWarmupDailyLog, { ...scope, planId: active.id }, { orderBy: { day: 'ASC' } }, scope)
        : [];
    const today = active
        ? logs.find((log) => log.day === dayKey(now)) ?? null
        : null;
    const limit = active
        ? warmupLimitForDay({
            dayIndex: active.dayIndex,
            startPerDay: active.startPerDay,
            targetPerDay: active.targetPerDay,
            profile: active.profile,
            customRate: active.customRate ? Number(active.customRate) : undefined,
        })
        : 0;
    return {
        plans: plans.map((plan) => ({
            id: plan.id,
            channelLabel: plan.channelLabel,
            communicationChannelId: plan.communicationChannelId,
            status: plan.status,
            dayIndex: plan.dayIndex,
            days: warmupPlanDays({
                startPerDay: plan.startPerDay,
                targetPerDay: plan.targetPerDay,
                profile: plan.profile,
                customRate: plan.customRate ? Number(plan.customRate) : undefined,
            }),
            startPerDay: plan.startPerDay,
            targetPerDay: plan.targetPerDay,
            profile: plan.profile,
            bounceBrake: Number(plan.bounceBrake),
            spamBrake: Number(plan.spamBrake),
            prioritizeEngaged: plan.prioritizeEngaged,
            brakeReason: plan.brakeReason ?? null,
        })),
        active: active
            ? {
                id: active.id,
                status: active.status,
                dayIndex: active.dayIndex,
                limit,
                sent: today?.sent ?? 0,
                remaining: remainingWarmupCapacity(limit, today?.sent ?? 0),
                brakeReason: active.brakeReason ?? null,
            }
            : null,
        series: logs.map((log) => ({
            day: log.day,
            limit: log.dailyLimit,
            sent: log.sent,
            bounceRate: log.sent > 0 ? log.hardBounces / log.sent : 0,
            spamRate: log.sent > 0 ? log.complaints / log.sent : 0,
        })),
    };
}
export async function rollupWarmupDay(em: EntityManager, scope: Scope, now: Date): Promise<void> {
    const plans = await findWithDecryption(em, MarketingDomainWarmupPlan, { ...scope, status: 'active' }, undefined, scope);
    for (const plan of plans) {
        await withMarketingXactLock(em, `warmup:${plan.id}:${dayKey(now)}`, async (tx) => {
            const locked = await findOneWithDecryption(tx, MarketingDomainWarmupPlan, { ...scope, id: plan.id }, undefined, scope);
            if (!locked || locked.status !== 'active')
                return;
            await rollupOneWarmupPlan(tx, scope, locked, now);
        });
    }
}
async function rollupOneWarmupPlan(em: EntityManager, scope: Scope, plan: MarketingDomainWarmupPlan, now: Date): Promise<void> {
    {
        const day = dayKey(now);
        const limit = warmupLimitForDay({
            dayIndex: plan.dayIndex,
            startPerDay: plan.startPerDay,
            targetPerDay: plan.targetPerDay,
            profile: plan.profile,
            customRate: plan.customRate ? Number(plan.customRate) : undefined,
        });
        let log = await findOneWithDecryption(em, MarketingDomainWarmupDailyLog, { planId: plan.id, day }, undefined, scope);
        if (!log) {
            log = em.create(MarketingDomainWarmupDailyLog, { ...scope, planId: plan.id, day, dailyLimit: limit });
            em.persist(log);
        }
        const brake = warmupBrakeTripped({
            sent: log.sent,
            hardBounces: log.hardBounces,
            complaints: log.complaints,
            bounceBrake: Number(plan.bounceBrake),
            spamBrake: Number(plan.spamBrake),
        });
        if (brake.tripped) {
            plan.status = 'paused';
            plan.pausedAt = now;
            plan.brakeReason = brake.reason;
        }
        else if (limit >= plan.targetPerDay) {
            plan.status = 'completed';
        }
        else {
            plan.dayIndex += 1;
        }
    }
    await em.flush();
}
export async function consumeWarmupSlot(em: EntityManager, scope: Scope, communicationChannelId: string | null, now: Date): Promise<{
    allowed: boolean;
    queued: boolean;
}> {
    if (!communicationChannelId)
        return { allowed: true, queued: false };
    const plan = await findOneWithDecryption(em, MarketingDomainWarmupPlan, { ...scope, communicationChannelId, status: 'active' }, undefined, scope);
    if (!plan)
        return { allowed: true, queued: false };
    const day = dayKey(now);
    return withMarketingXactLock(em, `warmup:${plan.id}:${day}`, async (tx) => {
        const locked = await findOneWithDecryption(tx, MarketingDomainWarmupPlan, { ...scope, id: plan.id, status: 'active' }, undefined, scope);
        if (!locked)
            return { allowed: true, queued: false };
        const limit = warmupLimitForDay({
            dayIndex: locked.dayIndex,
            startPerDay: locked.startPerDay,
            targetPerDay: locked.targetPerDay,
            profile: locked.profile,
            customRate: locked.customRate ? Number(locked.customRate) : undefined,
        });
        let log = await findOneWithDecryption(tx, MarketingDomainWarmupDailyLog, { planId: locked.id, day }, undefined, scope);
        if (!log) {
            log = tx.create(MarketingDomainWarmupDailyLog, { ...scope, planId: locked.id, day, dailyLimit: limit });
            tx.persist(log);
            try {
                await tx.flush();
            }
            catch (error) {
                if (!isUniqueViolation(error))
                    throw error;
                log = await findOneWithDecryption(tx, MarketingDomainWarmupDailyLog, { planId: locked.id, day }, undefined, scope);
                if (!log)
                    throw error;
            }
        }
        if (log.sent >= limit) {
            log.queued += 1;
            await tx.flush();
            markPrimarySticky();
            return { allowed: false, queued: true };
        }
        log.sent += 1;
        await tx.flush();
        markPrimarySticky();
        return { allowed: true, queued: false };
    });
}
