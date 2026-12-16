import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingSegment, MarketingSurveyPrompt } from "../data/entities.js";
import { matchesAudience } from "./engine/audience.js";
import type { ConditionExpression, SubjectDocument } from "./engine/types.js";
import type { MarketingScope } from "./scope.js";
import { loadSubjectScore } from "./tiers.js";
export type LoadedSubjectProfile = {
    document: SubjectDocument;
    exists: boolean;
    email: string | null;
    displayName: string | null;
};
/**
 * Loads order aggregates from `sales_orders` if the optional `sales` module tables exist.
 * Degrades cleanly to zero orders when `sales` is absent.
 */
async function loadOptionalOrderAggregates(em: EntityManager, scope: MarketingScope, subjectEntityId: string): Promise<SubjectDocument['orders']> {
    try {
        const rows = (await em.getConnection().execute(`select
         count(*)::int as order_count,
         coalesce(sum(coalesce(grand_total_gross_amount, 0)), 0)::float8 as total_gross,
         max(placed_at) as last_placed_at
       from sales_orders
       where tenant_id = ?
         and organization_id = ?
         and customer_entity_id = ?
         and deleted_at is null`, [scope.tenantId, scope.organizationId, subjectEntityId])) as Array<{
            order_count?: number;
            total_gross?: number;
            last_placed_at?: string | Date | null;
        }>;
        const row = rows[0];
        const count = Number(row?.order_count ?? 0);
        const totalGross = Number(row?.total_gross ?? 0);
        if (!count || !row?.last_placed_at) {
            return { count: 0, totalGross: 0 };
        }
        const lastDate = new Date(row.last_placed_at);
        const daysSinceLast = Math.max(0, Math.floor((Date.now() - lastDate.getTime()) / (24 * 60 * 60 * 1000)));
        return {
            count,
            totalGross,
            lastPlacedAt: lastDate.toISOString(),
            daysSinceLast,
        };
    }
    catch {
        return { count: 0, totalGross: 0 };
    }
}
async function loadCustomerTags(em: EntityManager, scope: MarketingScope, subjectEntityId: string): Promise<string[]> {
    try {
        const rows = (await em.getConnection().execute(`select t.slug, t.label
       from customer_tag_assignments a
       join customer_tags t on t.id = a.tag_id
       where a.tenant_id = ?
         and a.organization_id = ?
         and a.entity_id = ?`, [scope.tenantId, scope.organizationId, subjectEntityId])) as Array<{
            slug?: string | null;
            label?: string | null;
        }>;
        const values = new Set<string>();
        for (const row of rows) {
            if (row.slug)
                values.add(row.slug);
            if (row.label)
                values.add(row.label);
        }
        return Array.from(values);
    }
    catch {
        return [];
    }
}
export async function buildSubjectDocument(em: EntityManager, scope: MarketingScope, subjectEntityId: string, triggerPayload: Record<string, unknown> = {}, options: {
    includeSegments?: boolean;
} = {}): Promise<LoadedSubjectProfile> {
    const customer = await findOneWithDecryption(em, CustomerEntity, {
        id: subjectEntityId,
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        deletedAt: null,
    }, undefined, { tenantId: scope.tenantId, organizationId: scope.organizationId });
    const [tags, orders, score, latestSurvey] = await Promise.all([
        loadCustomerTags(em, scope, subjectEntityId),
        loadOptionalOrderAggregates(em, scope, subjectEntityId),
        loadSubjectScore(em, scope, subjectEntityId),
        em.findOne(MarketingSurveyPrompt, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId,
            score: { $ne: null },
        }, { orderBy: { answeredAt: 'DESC' } }),
    ]);
    const email = customer?.primaryEmail ?? null;
    const displayName = customer?.displayName ?? null;
    const document: SubjectDocument = {
        customer: customer
            ? {
                id: customer.id,
                email,
                displayName,
                createdAt: customer.createdAt ? new Date(customer.createdAt).toISOString() : null,
            }
            : null,
        tags,
        orders,
        score: {
            points: score.points,
            tier: score.tier,
            tierRank: score.tierRank,
        },
        survey: {
            nps: latestSurvey?.score ?? null,
        },
        trigger: triggerPayload,
    };
    if (options.includeSegments !== false) {
        const segments = await em.find(MarketingSegment, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        const matchedSlugs: string[] = [];
        for (const segment of segments) {
            if (matchesAudience((segment.expression ?? null) as ConditionExpression | null, document)) {
                matchedSlugs.push(segment.slug);
            }
        }
        document.segments = matchedSlugs;
    }
    return {
        document,
        exists: Boolean(customer),
        email,
        displayName,
    };
}
