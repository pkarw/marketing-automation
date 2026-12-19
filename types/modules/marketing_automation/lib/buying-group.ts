import type { EntityManager } from "@mikro-orm/postgresql";
import { CUSTOMER_PERSON_COMPANY_LINKS, CUSTOMER_PERSON_COMPANY_ROLES, CUSTOMER_ENTITY_ROLES, CUSTOMER_ENTITIES, } from "./external/tables.js";
import { buyingGroupIsActive, type BuyingGroupMember } from "./engine/buying-group.js";
import { emitMarketingAutomationEvent } from "../events.js";
export async function loadBuyingGroup(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, companyEntityId: string): Promise<{
    members: Array<BuyingGroupMember & {
        score: number;
        lastActivity: string | null;
    }>;
    active: boolean;
    activeCount: number;
}> {
    let links: Array<{
        person_entity_id: string;
        role: string | null;
    }> = [];
    try {
        links = await em.execute(`select link.person_entity_id,
              coalesce(role.role_value, entity_role.role_type) as role
         from ${CUSTOMER_PERSON_COMPANY_LINKS} link
         left join ${CUSTOMER_PERSON_COMPANY_ROLES} role
           on role.person_entity_id = link.person_entity_id
          and role.company_entity_id = link.company_entity_id
         left join ${CUSTOMER_ENTITY_ROLES} entity_role
           on entity_role.entity_id = link.person_entity_id
          and entity_role.deleted_at is null
         join ${CUSTOMER_ENTITIES} e on e.id = link.person_entity_id
        where link.company_entity_id = ?
          and link.tenant_id = ? and link.organization_id = ?
          and link.deleted_at is null
          and e.deleted_at is null
        limit 50`, [companyEntityId, scope.tenantId, scope.organizationId]);
    }
    catch {
        return { members: [], active: false, activeCount: 0 };
    }
    const members = [];
    for (const link of links) {
        const activity = await em.execute<Array<{
            last_at: Date | string | null;
            score: string | null;
        }>>(`select max(e.occurred_at) as last_at,
              coalesce((select sum(points) from marketing_customer_score_entries s
                         where s.subject_entity_id = ? and s.tenant_id = ? and s.organization_id = ?), 0)::text as score
         from marketing_message_send_events e
         join marketing_campaign_runs r on r.id = e.run_id
        where r.subject_entity_id = ?
          and e.tenant_id = ? and e.organization_id = ?`, [link.person_entity_id, scope.tenantId, scope.organizationId, link.person_entity_id, scope.tenantId, scope.organizationId]);
        const last = activity[0]?.last_at ? new Date(activity[0].last_at) : null;
        members.push({
            personEntityId: link.person_entity_id,
            role: link.role,
            lastActivityAt: last,
            score: Number(activity[0]?.score ?? 0) || 0,
            lastActivity: last ? last.toISOString() : null,
        });
    }
    const active = buyingGroupIsActive(members, { minPeople: 2, windowDays: 14, now: new Date() });
    return {
        members,
        active,
        activeCount: members.filter((member) => member.lastActivityAt && Date.now() - member.lastActivityAt.getTime() <= 14 * 86400000).length,
    };
}
export async function maybeEmitBuyingGroup(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, personEntityId: string): Promise<void> {
    try {
        const companies = await em.execute<Array<{
            company_entity_id: string;
        }>>(`select company_entity_id from ${CUSTOMER_PERSON_COMPANY_LINKS}
        where person_entity_id = ? and tenant_id = ? and organization_id = ? and deleted_at is null`, [personEntityId, scope.tenantId, scope.organizationId]);
        for (const row of companies) {
            const group = await loadBuyingGroup(em, scope, row.company_entity_id);
            if (!group.active)
                continue;
            await emitMarketingAutomationEvent('marketing_automation.company.buying_group_active', {
                entityId: row.company_entity_id,
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                activeCount: group.activeCount,
            }, { persistent: true });
        }
    }
    catch {
        // Optional CRM tables.
    }
}
