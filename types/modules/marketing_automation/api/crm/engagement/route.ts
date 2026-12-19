import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import type { RbacService } from "@open-mercato/core/modules/auth/services/rbacService";
import { MarketingCampaign, MarketingCampaignRun, MarketingConsent, MarketingCustomerScoreEntry, MarketingMessageSend, MarketingSalesReplyPause } from "../../../data/entities.js";
import { loadBuyingGroup } from "../../../lib/buying-group.js";
import { isMissingRelation, loadSubjectDealFacts, subjectHasOpenDeal } from "../../../lib/crm/deal-read.js";
import { CUSTOMER_DEAL_PEOPLE, CUSTOMER_ENTITIES, CUSTOMER_PERSON_COMPANY_LINKS } from "../../../lib/external/tables.js";
import { resolveHoldoutSuppression } from "../../../lib/holdout.js";
import { loadContactPredictive } from "../../../lib/analytics/predictive-read.js";
import { listBrandMappings } from "../../../lib/brands.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export const metadata = routeMetadata;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function personIdsFor(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, entityType: string, entityId: string): Promise<string[]> {
    if (entityType === 'person')
        return [entityId];
    try {
        if (entityType === 'company') {
            const rows = await em.execute<Array<{
                person_entity_id: string;
            }>>(`select link.person_entity_id
           from ${CUSTOMER_PERSON_COMPANY_LINKS} link
           join ${CUSTOMER_ENTITIES} e on e.id = link.person_entity_id
          where link.company_entity_id = ?
            and link.tenant_id = ? and link.organization_id = ?
            and link.deleted_at is null
            and e.deleted_at is null
          limit 50`, [entityId, scope.tenantId, scope.organizationId]);
            return rows.map((row) => row.person_entity_id);
        }
        const rows = await em.execute<Array<{
            person_entity_id: string;
        }>>(`select l.person_entity_id
         from ${CUSTOMER_DEAL_PEOPLE} l
         join ${CUSTOMER_ENTITIES} e on e.id = l.person_entity_id
        where l.deal_id = ?
          and e.tenant_id = ? and e.organization_id = ?
          and e.deleted_at is null
        limit 50`, [entityId, scope.tenantId, scope.organizationId]);
        return rows.map((row) => row.person_entity_id);
    }
    catch (error) {
        if (isMissingRelation(error))
            return [];
        throw error;
    }
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const url = new URL(req.url);
    const entityType = url.searchParams.get('entityType') ?? url.searchParams.get('resourceKind') ?? '';
    const entityId = url.searchParams.get('entityId') ?? url.searchParams.get('resourceId') ?? '';
    const normalized = entityType.replace('customers.', '');
    if (!['person', 'company', 'deal'].includes(normalized) || !UUID.test(entityId)) {
        return NextResponse.json({ error: 'Invalid entity', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const people = await personIdsFor(em, scope, normalized, entityId);
    if (people.length === 0) {
        return NextResponse.json({
            entityType: normalized,
            entityId,
            people: [],
            journeys: [],
            messages: [],
            consent: [],
            openDeal: false,
        });
    }
    const [runs, sends, consents, deals, openDeal, scores] = await Promise.all([
        findWithDecryption(em, MarketingCampaignRun, { ...scope, subjectEntityId: { $in: people } }, { orderBy: { startedAt: 'DESC' }, limit: 20 }, scope),
        findWithDecryption(em, MarketingMessageSend, { ...scope, subjectEntityId: { $in: people } }, { orderBy: { sentAt: 'DESC' }, limit: 20 }, scope),
        findWithDecryption(em, MarketingConsent, { ...scope, subjectEntityId: { $in: people } }, undefined, scope),
        loadSubjectDealFacts(em, people[0], scope, new Date()),
        subjectHasOpenDeal(em, people[0], scope),
        findWithDecryption(em, MarketingCustomerScoreEntry, { ...scope, subjectEntityId: { $in: people } }, undefined, scope),
    ]);
    const score = Math.max(0, Math.min(100, scores.reduce((sum, row) => sum + row.points, 0)));
    const campaignIds = [...new Set(runs.map((run) => run.campaignId))];
    const campaigns = campaignIds.length
        ? await findWithDecryption(em, MarketingCampaign, { ...scope, id: { $in: campaignIds } }, undefined, scope)
        : [];
    const names = new Map(campaigns.map((campaign) => [campaign.id, campaign.name]));
    const buyingGroup = normalized === 'company' ? await loadBuyingGroup(em, scope, entityId) : undefined;
    const memberIds = buyingGroup?.members.map((member) => member.personEntityId) ?? [];
    const rbac = container.resolve<RbacService>('rbacService');
    const mayReadNames = memberIds.length > 0 && await rbac.userHasAllFeatures(auth.sub, ['customers.people.view'], { tenantId: auth.tenantId ?? null, organizationId });
    const namedPeople = mayReadNames
        ? (await findWithDecryption(em, CustomerEntity, { id: { $in: memberIds }, ...scope, deletedAt: null }, undefined, scope)) as Array<{
            id: string;
            displayName?: string | null;
        }>
        : [];
    const displayNames = new Map(namedPeople.map((person) => [person.id, person.displayName ?? null]));
    const pauses = await findWithDecryption(em, MarketingSalesReplyPause, { ...scope, subjectEntityId: { $in: people } }, { orderBy: { pausedAt: 'DESC' }, limit: 20 }, scope);
    const pauseCampaignIds = [...new Set(pauses.map((row) => row.campaignId))];
    const pauseCampaigns = pauseCampaignIds.length
        ? await findWithDecryption(em, MarketingCampaign, { ...scope, id: { $in: pauseCampaignIds } }, undefined, scope)
        : [];
    const pauseNames = new Map(pauseCampaigns.map((campaign) => [campaign.id, campaign.name]));
    return NextResponse.json({
        entityType: normalized,
        entityId,
        people,
        openDeal,
        score,
        deals,
        consent: consents.map((row) => ({
            subjectEntityId: row.subjectEntityId,
            channel: row.channel,
            state: row.state,
            source: row.source,
        })),
        journeys: runs.map((run) => ({
            id: run.id,
            campaignId: run.campaignId,
            campaignName: names.get(run.campaignId) ?? null,
            subjectEntityId: run.subjectEntityId,
            status: run.status,
            currentStepId: run.currentStepId ?? null,
            startedAt: run.startedAt.toISOString(),
        })),
        messages: sends.map((send) => ({
            id: send.id,
            subjectEntityId: send.subjectEntityId,
            channel: send.channel,
            status: send.status,
            suppressionReason: send.suppressionReason ?? null,
            sentAt: send.sentAt.toISOString(),
        })),
        buyingGroup: buyingGroup
            ? {
                ...buyingGroup,
                members: buyingGroup.members.map((member) => ({
                    ...member,
                    lastActivityAt: undefined,
                    displayName: displayNames.get(member.personEntityId) ?? null,
                    profileUrl: `/backend/customers/people/${member.personEntityId}`,
                })),
            }
            : undefined,
        serviceGuard: await (async () => {
            const personId = people[0];
            if (!personId)
                return null;
            const { loadOpenServiceCases } = await import("../../../lib/service-guard-read.js");
            const cases = await loadOpenServiceCases(em, { tenantId: auth.tenantId!, organizationId }, personId);
            return cases[0] ? { active: true, label: cases[0].label, href: cases[0].href, kind: cases[0].kind } : { active: false };
        })(),
        holdout: await resolveHoldoutSuppression(em, scope, people[0], new Date(), { purpose: 'promotional' }).then((result) => (result.holdout
            ? { active: result.held || result.bucket === 'holdout', name: result.holdout.name, endsAt: result.holdout.endsAt?.toISOString() ?? null, bucket: result.bucket }
            : null)),
        predictive: people[0]
            ? { ...(await loadContactPredictive(em, scope, people[0])), currency: await (await import("../../../lib/analytics/revenue.js")).resolveBaseCurrencyCode(container, scope) }
            : null,
        brands: await listBrandMappings(em, scope),
        salesReplyPauses: pauses.map((row) => ({
            runId: row.runId,
            campaignId: row.campaignId,
            campaignName: pauseNames.get(row.campaignId) ?? null,
            messageUrl: row.messageUrl ?? null,
            explain: row.explain ?? null,
            pausedAt: row.pausedAt.toISOString(),
            resumeAt: row.resumeAt?.toISOString() ?? null,
            resumedAt: row.resumedAt?.toISOString() ?? null,
            reaction: row.reaction,
        })),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read crm/engagement",
    methods: {
        GET: {
            summary: "Read crm/engagement",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
