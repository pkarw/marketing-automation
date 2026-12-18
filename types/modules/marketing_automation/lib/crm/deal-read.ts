import type { EntityManager } from "@mikro-orm/postgresql";
import { CUSTOMER_DEAL_COMPANIES, CUSTOMER_DEAL_PEOPLE, CUSTOMER_DEAL_STAGE_TRANSITIONS, CUSTOMER_DEALS, CUSTOMER_ENTITIES, CUSTOMER_PERSON_COMPANY_LINKS, } from "../external/tables.js";
import { classifyDealOutcome } from "../engine/deal-status.js";
import type { DealOutcome } from "../engine/deal-status.js";
export type DealScope = {
    tenantId: string;
    organizationId: string;
};
export type DealSnapshot = {
    id: string;
    title: string | null;
    status: string | null;
    pipelineId: string | null;
    pipelineStageId: string | null;
    pipelineStage: string | null;
    valueAmount: number | null;
    currencyCode: string | null;
    ownerUserId: string | null;
    outcome: DealOutcome;
    primaryPersonId: string | null;
    stageChanged: boolean;
};
const MISSING_RELATION = new Set(['42P01', '42703']);
export function isMissingRelation(error: unknown): boolean {
    const code = (error as {
        code?: string;
    } | null)?.code;
    if (code && MISSING_RELATION.has(code))
        return true;
    const message = error instanceof Error ? error.message : String(error ?? '');
    return /relation .* does not exist/i.test(message) || /column .* does not exist/i.test(message);
}
function readString(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
}
function readAmount(value: unknown): number | null {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : null;
    const parsed = Number.parseFloat(String(value ?? ''));
    return Number.isFinite(parsed) ? parsed : null;
}
/**
 * The deal row plus its primary person.
 *
 * Returns null when the deal is gone. Returns a snapshot with a null person when the deal has
 * no primary contact — the caller decides that is "no journey", not an error.
 * A missing deals table is null as well: an installation without CRM deals must not throw.
 */
export async function loadDealSnapshot(em: EntityManager, dealId: string, scope: DealScope, now: Date = new Date()): Promise<DealSnapshot | null> {
    try {
        const rows = await em.execute<Array<Record<string, unknown>>>(`select d.id, d.title, d.status, d.pipeline_id, d.pipeline_stage_id, d.pipeline_stage,
              d.value_amount, d.value_currency, d.owner_user_id, d.closure_outcome,
              (
                select l.person_entity_id
                  from ${CUSTOMER_DEAL_PEOPLE} l
                  join ${CUSTOMER_ENTITIES} e on e.id = l.person_entity_id
                 where l.deal_id = d.id
                   and l.is_primary = true
                   and e.tenant_id = d.tenant_id
                   and e.organization_id = d.organization_id
                   and e.deleted_at is null
                   and e.kind = 'person'
                 limit 1
              ) as primary_person_id,
              exists (
                select 1 from ${CUSTOMER_DEAL_STAGE_TRANSITIONS} t
                 where t.deal_id = d.id
                   and t.is_active = true
                   and t.deleted_at is null
                   and t.transitioned_at > cast(? as timestamptz)
              ) as stage_changed
         from ${CUSTOMER_DEALS} d
        where d.id = ?
          and d.tenant_id = ? and d.organization_id = ?
          and d.deleted_at is null
        limit 1`, [new Date(now.getTime() - 2 * 60000), dealId, scope.tenantId, scope.organizationId]);
        const row = rows[0];
        if (!row)
            return null;
        const status = readString(row.status);
        const closure = readString(row.closure_outcome);
        return {
            id: readString(row.id) ?? dealId,
            title: readString(row.title),
            status,
            pipelineId: readString(row.pipeline_id),
            pipelineStageId: readString(row.pipeline_stage_id),
            pipelineStage: readString(row.pipeline_stage),
            valueAmount: readAmount(row.value_amount),
            currencyCode: readString(row.value_currency),
            ownerUserId: readString(row.owner_user_id),
            outcome: classifyDealOutcome(status, closure),
            primaryPersonId: readString(row.primary_person_id),
            stageChanged: row.stage_changed === true || row.stage_changed === 't' || row.stage_changed === 'true',
        };
    }
    catch (error) {
        if (isMissingRelation(error))
            return null;
        throw error;
    }
}
export type SubjectDealFacts = {
    openCount: number;
    openValue: number;
    lastOutcome?: 'won' | 'lost' | 'closed';
    daysSinceClosed?: number;
    stage?: string;
};
const OPEN_STATUS_SQL = `d.closure_outcome is null and lower(d.status) not in ('win', 'won', 'lost', 'loose', 'closed')`;
function dealAudienceWhere(personParam: string): string {
    return `(
    exists (
      select 1 from ${CUSTOMER_DEAL_PEOPLE} p
       where p.deal_id = d.id and p.person_entity_id = ${personParam}
    )
    or exists (
      select 1
        from ${CUSTOMER_DEAL_COMPANIES} c
        join ${CUSTOMER_PERSON_COMPANY_LINKS} link
          on link.company_entity_id = c.company_entity_id
         and link.person_entity_id = ${personParam}
         and link.deleted_at is null
         and link.tenant_id = d.tenant_id
         and link.organization_id = d.organization_id
       where c.deal_id = d.id
    )
  )`;
}
/** Deal facts for one person. Null when the CRM deals table is not installed. */
export async function loadSubjectDealFacts(em: EntityManager, subjectEntityId: string, scope: DealScope, now: Date): Promise<SubjectDealFacts | null> {
    try {
        const openRows = await em.execute<Array<{
            open_count: string | number;
            open_value: string | number | null;
        }>>(`select count(*) filter (where ${OPEN_STATUS_SQL}) as open_count,
              coalesce(sum(d.value_amount) filter (where ${OPEN_STATUS_SQL}), 0) as open_value
         from ${CUSTOMER_DEALS} d
        where d.tenant_id = ? and d.organization_id = ?
          and d.deleted_at is null
          and ${dealAudienceWhere('?')}`, [scope.tenantId, scope.organizationId, subjectEntityId, subjectEntityId]);
        const closed = await em.execute<Array<{
            outcome: string | null;
            status: string | null;
            closed_at: Date | string | null;
            stage: string | null;
        }>>(`select d.closure_outcome as outcome, d.status, coalesce(d.updated_at, d.created_at) as closed_at, d.pipeline_stage as stage
         from ${CUSTOMER_DEALS} d
        where d.tenant_id = ? and d.organization_id = ?
          and d.deleted_at is null
          and not (${OPEN_STATUS_SQL})
          and ${dealAudienceWhere('?')}
        order by coalesce(d.updated_at, d.created_at) desc
        limit 1`, [scope.tenantId, scope.organizationId, subjectEntityId, subjectEntityId]);
        const open = openRows[0];
        const last = closed[0];
        const outcome = last ? classifyDealOutcome(readString(last.status), readString(last.outcome)) : 'open';
        const closedAt = last?.closed_at ? new Date(last.closed_at) : null;
        const days = closedAt && Number.isFinite(closedAt.getTime())
            ? Math.max(0, Math.floor((now.getTime() - closedAt.getTime()) / 86400000))
            : undefined;
        const facts: SubjectDealFacts = {
            openCount: Number(open?.open_count ?? 0) || 0,
            openValue: readAmount(open?.open_value) ?? 0,
        };
        if (last && outcome !== 'open') {
            facts.lastOutcome = outcome;
            if (days !== undefined)
                facts.daysSinceClosed = days;
            const stage = readString(last.stage);
            if (stage)
                facts.stage = stage;
        }
        return facts;
    }
    catch (error) {
        if (isMissingRelation(error))
            return null;
        throw error;
    }
}
export function dealTriggerContext(deal: DealSnapshot, signal: string): Record<string, unknown> {
    return {
        dealId: deal.id,
        dealTitle: deal.title,
        dealValue: deal.valueAmount,
        currencyCode: deal.currencyCode,
        outcome: deal.outcome,
        dealStage: deal.pipelineStage,
        dealOwner: deal.ownerUserId,
        pipelineId: deal.pipelineId,
        pipelineStageId: deal.pipelineStageId,
        pipelineStage: deal.pipelineStage,
        dealSignal: signal,
    };
}
/**
 * True when the person, or a company they currently work at, has a deal that is still open.
 *
 * `closure_outcome` is null on every open deal. A non-null outcome is closed even when status
 * was left as a tenant word. A missing table answers false: the guard must not take the
 * installation down.
 */
export async function subjectHasOpenDeal(em: EntityManager, subjectEntityId: string, scope: DealScope): Promise<boolean> {
    try {
        const rows = await em.execute<Array<{
            open: number;
        }>>(`select 1 as open
         from ${CUSTOMER_DEALS} d
        where d.tenant_id = ? and d.organization_id = ?
          and d.deleted_at is null
          and d.closure_outcome is null
          and lower(d.status) not in ('win', 'won', 'lost', 'loose', 'closed')
          and (
            exists (
              select 1 from ${CUSTOMER_DEAL_PEOPLE} p
               where p.deal_id = d.id and p.person_entity_id = ?
            )
            or exists (
              select 1
                from ${CUSTOMER_DEAL_COMPANIES} c
                join ${CUSTOMER_PERSON_COMPANY_LINKS} link
                  on link.company_entity_id = c.company_entity_id
                 and link.person_entity_id = ?
                 and link.deleted_at is null
                 and link.tenant_id = d.tenant_id
                 and link.organization_id = d.organization_id
               where c.deal_id = d.id
            )
          )
        limit 1`, [scope.tenantId, scope.organizationId, subjectEntityId, subjectEntityId]);
        return rows.length > 0;
    }
    catch (error) {
        if (isMissingRelation(error))
            return false;
        throw error;
    }
}
