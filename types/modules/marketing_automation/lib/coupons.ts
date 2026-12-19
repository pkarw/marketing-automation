import { randomBytes } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import type { CommandRuntimeContext } from "@open-mercato/shared/lib/commands/types";
import { MarketingIssuedCoupon } from "../data/entities.js";
import { readCapabilities } from "./capabilities.js";
import { couponExpiresAt, generateCouponCode, ISSUE_PROMOTION_CODE_DEFAULTS, } from "./engine/coupon-code.js";
import { PROMOTION_GENERATED_CODES, PROMOTION_RULES, PROMOTIONS, } from "./external/tables.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type CouponScope = {
    tenantId: string;
    organizationId: string;
};
export type IssueCouponInput = {
    promotionId: string | null;
    prefix: string;
    randomLength: number;
    expiresInMinutes: number;
    maxUsesPerCustomer: number;
    dedupe: boolean;
    campaignId: string;
    runId: string | null;
    contactId: string;
    now: Date;
};
export type IssuedCoupon = {
    code: string;
    expiresAt: Date;
    reused: boolean;
    promotionId: string | null;
};
async function loadPromotion(em: EntityManager, scope: CouponScope, promotionId: string) {
    const rows = await em.execute<Array<{
        id: string;
        name: string;
        active: boolean;
        ends_at: Date | null;
    }>>(`select id, name, active, ends_at from ${PROMOTIONS}
      where id = ? and tenant_id = ? and organization_id = ? and deleted_at is null`, [promotionId, scope.tenantId, scope.organizationId]);
    return rows[0] ?? null;
}
async function linkedCodeId(em: EntityManager, scope: CouponScope, promotionId: string): Promise<string | null> {
    const rows = await em.execute<Array<{
        config: {
            codeId?: string;
        } | string;
    }>>(`select config from ${PROMOTION_RULES}
      where promotion_id = ? and tenant_id = ? and organization_id = ? and rule_type = 'code'
      limit 1`, [promotionId, scope.tenantId, scope.organizationId]);
    const config = rows[0]?.config;
    if (!config)
        return null;
    const parsed = typeof config === 'string' ? JSON.parse(config) as {
        codeId?: string;
    } : config;
    return typeof parsed.codeId === 'string' ? parsed.codeId : null;
}
export async function findReusableCoupon(em: EntityManager, scope: CouponScope, contactId: string, campaignId: string, promotionId: string | null, now: Date): Promise<MarketingIssuedCoupon | null> {
    const existing = await findWithDecryption(em, MarketingIssuedCoupon, {
        ...scope,
        contactId,
        campaignId,
        redeemedAt: null,
    }, { orderBy: { createdAt: 'DESC' }, limit: 5 }, scope);
    return existing.find((row) => ((!promotionId || row.promotionId === promotionId)
        && (!row.expiresAt || row.expiresAt.getTime() > now.getTime()))) ?? null;
}
export async function issuePromotionCoupon(em: EntityManager, scope: CouponScope, input: IssueCouponInput, command: {
    commandBus: CommandBus;
    commandContext: CommandRuntimeContext;
} | null): Promise<IssuedCoupon | {
    exhausted: true;
    reason: string;
}> {
    const capabilities = await readCapabilities(em);
    if (!capabilities.promotions)
        return { exhausted: true, reason: 'promotions module missing' };
    if (input.dedupe) {
        const reused = await findReusableCoupon(em, scope, input.contactId, input.campaignId, input.promotionId, input.now);
        if (reused) {
            return {
                code: reused.code,
                expiresAt: reused.expiresAt ?? couponExpiresAt(input.now, input.expiresInMinutes, null),
                reused: true,
                promotionId: reused.promotionId ?? null,
            };
        }
    }
    let promotionEndsAt: Date | null = null;
    if (input.promotionId) {
        const promotion = await loadPromotion(em, scope, input.promotionId);
        if (!promotion || promotion.active !== true)
            return { exhausted: true, reason: 'promotion inactive' };
        promotionEndsAt = promotion.ends_at ? new Date(promotion.ends_at) : null;
        if (promotionEndsAt && promotionEndsAt.getTime() <= input.now.getTime()) {
            return { exhausted: true, reason: 'promotion expired' };
        }
    }
    const expiresAt = couponExpiresAt(input.now, input.expiresInMinutes, promotionEndsAt);
    let code: string | null = null;
    if (input.promotionId) {
        const parentCodeId = await linkedCodeId(em, scope, input.promotionId);
        if (parentCodeId) {
            const pool = await em.execute<Array<{
                id: string;
                code: string;
            }>>(`select g.id, g.code
           from ${PROMOTION_GENERATED_CODES} g
          where g.code_id = ? and g.tenant_id = ? and g.organization_id = ? and g.active = true
            and not exists (
              select 1 from marketing_issued_coupons i
               where i.tenant_id = g.tenant_id and i.organization_id = g.organization_id and i.code = g.code
            )
          order by g.created_at asc
          limit 1`, [parentCodeId, scope.tenantId, scope.organizationId]);
            if (pool[0])
                code = pool[0].code;
        }
    }
    if (!code) {
        code = generateCouponCode(input.prefix, input.randomLength, (size) => randomBytes(size));
        if (command) {
            try {
                await command.commandBus.execute('promotions.code.create', {
                    input: {
                        name: `MA ${code}`,
                        type: 'static',
                        code,
                        usage: 'single',
                        usagePerCustomer: input.maxUsesPerCustomer || ISSUE_PROMOTION_CODE_DEFAULTS.maxUsesPerCustomer,
                        active: true,
                    },
                    ctx: command.commandContext,
                });
            }
            catch {
                // Unique collision or promotions command unavailable: still record the issued code for messaging.
            }
        }
    }
    const row = em.create(MarketingIssuedCoupon, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        campaignId: input.campaignId,
        runId: input.runId,
        contactId: input.contactId,
        promotionId: input.promotionId,
        code,
        expiresAt,
        createdAt: input.now,
    });
    em.persist(row);
    await em.flush();
    return { code, expiresAt, reused: false, promotionId: input.promotionId };
}
export async function markCouponRedeemed(em: EntityManager, scope: CouponScope, code: string, orderId: string | null, discountAmount: string | null, currencyCode: string | null, now: Date): Promise<void> {
    const row = await findOneWithDecryption(em, MarketingIssuedCoupon, { ...scope, code }, undefined, scope);
    if (!row || row.redeemedAt)
        return;
    row.redeemedAt = now;
    row.orderId = orderId;
    row.discountAmount = discountAmount;
    row.currencyCode = currencyCode;
    await em.flush();
}
export async function listActivePromotions(em: EntityManager, scope: CouponScope, search: string): Promise<Array<{
    id: string;
    name: string;
    description: string | null;
    active: boolean;
    endsAt: string | null;
}>> {
    const capabilities = await readCapabilities(em);
    if (!capabilities.promotions)
        return [];
    const like = `%${search.trim()}%`;
    const rows = await em.execute<Array<{
        id: string;
        name: string;
        description: string | null;
        active: boolean;
        ends_at: Date | null;
    }>>(`select id, name, description, active, ends_at from ${PROMOTIONS}
      where tenant_id = ? and organization_id = ? and deleted_at is null
        and (? = '%%' or name ilike ? or coalesce(description, '') ilike ?)
      order by active desc, name asc
      limit 50`, [scope.tenantId, scope.organizationId, like, like, like]);
    return rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        active: row.active === true,
        endsAt: row.ends_at ? new Date(row.ends_at).toISOString() : null,
    }));
}
export async function promotionSummary(em: EntityManager, scope: CouponScope, promotionId: string) {
    const capabilities = await readCapabilities(em);
    if (!capabilities.promotions)
        return null;
    const promotion = await loadPromotion(em, scope, promotionId);
    if (!promotion)
        return null;
    const codeId = await linkedCodeId(em, scope, promotionId);
    let poolRemaining: number | null = null;
    if (codeId) {
        const counts = await em.execute<Array<{
            remaining: string;
        }>>(`select count(*)::text as remaining from ${PROMOTION_GENERATED_CODES}
        where code_id = ? and tenant_id = ? and organization_id = ? and active = true`, [codeId, scope.tenantId, scope.organizationId]);
        poolRemaining = Number(counts[0]?.remaining ?? 0);
    }
    return {
        id: promotion.id,
        name: promotion.name,
        active: promotion.active === true,
        endsAt: promotion.ends_at ? new Date(promotion.ends_at).toISOString() : null,
        poolRemaining,
    };
}
