import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingRfmSnapshot } from "../data/entities.js";
import { classifyRfmGroup, type RfmBuyer } from "./engine/rfm-groups.js";
import { emitMarketingAutomationEvent } from "../events.js";
import { SALES_ORDERS } from "./external/tables.js";
import { hasSales } from "./capabilities.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export async function refreshRfmSnapshots(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, now: Date): Promise<number> {
    if (!(await hasSales(em)))
        return 0;
    const rows = await em.execute<Array<{
        customer_entity_id: string;
        frequency: string;
        monetary: string;
        last_placed: Date | string;
    }>>(`select customer_entity_id,
            count(*)::text as frequency,
            coalesce(sum(grand_total_gross_amount), 0)::text as monetary,
            max(placed_at) as last_placed
       from ${SALES_ORDERS}
      where tenant_id = ? and organization_id = ? and deleted_at is null
        and customer_entity_id is not null and placed_at is not null
        and (status is null or status not in ('canceled', 'cancelled'))
      group by customer_entity_id`, [scope.tenantId, scope.organizationId]);
    const buyers: RfmBuyer[] = rows.map((row) => ({
        subjectEntityId: row.customer_entity_id,
        recencyDays: Math.max(0, (now.getTime() - new Date(row.last_placed).getTime()) / 86400000),
        frequency: Number(row.frequency) || 0,
        monetary: Number.parseFloat(row.monetary) || 0,
    }));
    if (buyers.length === 0)
        return 0;
    let changed = 0;
    for (const buyer of buyers) {
        const group = classifyRfmGroup(buyer, buyers);
        const existing = await findOneWithDecryption(em, MarketingRfmSnapshot, { ...scope, subjectEntityId: buyer.subjectEntityId }, undefined, scope);
        if (!existing) {
            em.persist(em.create(MarketingRfmSnapshot, {
                ...scope,
                subjectEntityId: buyer.subjectEntityId,
                previousGroup: null,
                currentGroup: group,
                changedAt: now,
            }));
            continue;
        }
        if (existing.currentGroup === group)
            continue;
        const previous = existing.currentGroup;
        existing.previousGroup = previous;
        existing.currentGroup = group;
        existing.changedAt = now;
        changed += 1;
        await emitMarketingAutomationEvent('marketing_automation.rfm.segment_changed', {
            entityId: buyer.subjectEntityId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            previousGroup: previous,
            currentGroup: group,
        }, { persistent: true });
    }
    await em.flush();
    return changed;
}
