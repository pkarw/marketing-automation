import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingEmailSuppression, MarketingEspEvent, MarketingMessageSend, MarketingMessageSendEvent, MarketingStaticListMember } from "../../data/entities.js";
import { marketingEmailHashCandidates } from "../../lib/email-lookup.js";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.consent.manage'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [suppressions, events, delivered, bounced, sent] = await Promise.all([
        findWithDecryption(em, MarketingEmailSuppression, scope, { orderBy: { createdAt: 'DESC' }, limit: 100 }, scope),
        findWithDecryption(em, MarketingEspEvent, scope, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope),
        em.count(MarketingMessageSendEvent, { ...scope, type: 'delivered', occurredAt: { $gte: since } }),
        em.count(MarketingEspEvent, { ...scope, kind: 'hard_bounce', createdAt: { $gte: since } }),
        em.count(MarketingMessageSend, { ...scope, channel: 'email', sentAt: { $gte: since } }),
    ]);
    const complaints = await em.count(MarketingEspEvent, { ...scope, kind: 'spam_complaint', createdAt: { $gte: since } });
    const hashes = suppressions.map((row) => row.emailHash);
    const members = hashes.length
        ? await findWithDecryption(em, MarketingStaticListMember, { ...scope }, undefined, scope)
        : [];
    const emails = new Map<string, string>();
    for (const row of members) {
        emails.set(row.normalizedEmailHash, row.email);
        for (const candidate of marketingEmailHashCandidates(row.email))
            emails.set(candidate, row.email);
    }
    const bounceRate = sent > 0 ? bounced / sent : 0;
    const complaintRate = sent > 0 ? complaints / sent : 0;
    return NextResponse.json({
        bounceRate,
        complaintRate,
        complaintLevel: complaintRate >= 0.003 ? 'critical' : complaintRate >= 0.001 ? 'warning' : 'ok',
        activeSuppressions: suppressions.length,
        delivered30d: delivered,
        suppressions: suppressions.map((row) => ({
            id: row.id,
            email: emails.get(row.emailHash) ?? row.emailHash.slice(0, 12),
            reason: row.reason,
            source: row.source,
            createdAt: row.createdAt.toISOString(),
        })),
        events: events.map((row) => ({
            id: row.id,
            provider: row.provider,
            kind: row.kind,
            createdAt: row.createdAt.toISOString(),
        })),
        webhooks: {
            resend: '/api/marketing_automation/webhooks/esp/resend',
            postmark: '/api/marketing_automation/webhooks/esp/postmark',
            ses: '/api/marketing_automation/webhooks/esp/ses',
        },
    });
}
export async function DELETE(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = new URL(req.url).searchParams.get('id') ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(id))
        return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        ok: true;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.deliverability.delete_suppression',
        input: { id },
        resourceKind: 'marketing_automation.email_suppression',
        resourceId: id,
        operation: 'delete',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read deliverability",
    methods: {
        GET: {
            summary: "Read deliverability",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        DELETE: {
            summary: "Delete deliverability",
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
