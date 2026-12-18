import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingDoiToken, MarketingForm, MarketingFormSubmission, MarketingStaticListMember } from "../../../../../data/entities.js";
import { ORGANIZATIONS } from "../../../../../lib/external/tables.js";
import { emailHash } from "../../../../../lib/lists/import-plan.js";
import { findSubjectByEmailWithIndex, upsertEmailIndex } from "../../../../../lib/email-index.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../../lib/rate-limit.js";
import { emitMarketingAutomationEvent } from "../../../../../events.js";
import { buildCampaignCommandContext } from "../../../../../lib/command-context.js";
export const metadata = {
    GET: { requireAuth: false },
    POST: { requireAuth: false },
};
const submitSchema = z.object({
    email: z.string().email(),
    firstName: z.string().max(80).optional(),
    lastName: z.string().max(80).optional(),
    phone: z.string().max(40).optional(),
    company: z.string().max(160).optional(),
    website: z.string().max(200).optional(),
});
function readSlug(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const index = parts.indexOf('forms');
    return index >= 0 ? parts[index + 1] ?? '' : '';
}
async function scopeFor(em: EntityManager, orgSlug: string) {
    const rows = await em.execute<Array<{
        id: string;
        tenant_id: string;
    }>>(`select id, tenant_id from ${ORGANIZATIONS} where slug = ? and is_active = true limit 1`, [orgSlug]);
    const row = rows[0];
    if (!row)
        return null;
    return { tenantId: row.tenant_id, organizationId: row.id };
}
export async function GET(req: Request) {
    const slug = readSlug(req);
    const orgSlug = new URL(req.url).searchParams.get('org') ?? '';
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = await scopeFor(em, orgSlug);
    if (!scope)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const form = await em.findOne(MarketingForm, { ...scope, slug, status: 'published' });
    if (!form)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
        title: form.title,
        description: form.description ?? null,
        fields: form.fields,
        consentText: form.consentText ?? null,
        doubleOptInEnabled: form.doubleOptInEnabled,
        thankYouMessage: form.thankYouMessage ?? null,
    });
}
export async function POST(req: Request) {
    const slug = readSlug(req);
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'form-submit',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many submissions',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const orgSlug = new URL(req.url).searchParams.get('org') ?? '';
    const parsed = submitSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || parsed.data.website) {
        return NextResponse.json({ ok: true });
    }
    const em = container.resolve<EntityManager>('em');
    const scope = await scopeFor(em, orgSlug);
    if (!scope)
        return NextResponse.json({ ok: true });
    const form = await em.findOne(MarketingForm, { ...scope, slug, status: 'published' });
    if (!form)
        return NextResponse.json({ ok: true });
    const email = parsed.data.email.trim().toLowerCase();
    const submission = em.create(MarketingFormSubmission, {
        ...scope,
        formId: form.id,
        email,
        normalizedEmailHash: emailHash(email),
        payload: parsed.data,
        status: form.doubleOptInEnabled ? 'pending_doi' : 'completed',
    });
    em.persist(submission);
    if (form.doubleOptInEnabled) {
        const token = randomBytes(32).toString('base64url');
        em.persist(em.create(MarketingDoiToken, {
            ...scope,
            submissionId: submission.id,
            tokenHash: createHash('sha256').update(token).digest('hex'),
            email,
            expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        }));
        await em.flush();
        return NextResponse.json({ ok: true, pending: true, token });
    }
    await completeSubmission(container, em, scope, form, submission, email, parsed.data);
    return NextResponse.json({ ok: true });
}
export async function completeSubmission(container: Awaited<ReturnType<typeof createRequestContainer>>, em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, form: MarketingForm, submission: MarketingFormSubmission, email: string, payload: {
    firstName?: string;
    lastName?: string;
}) {
    let contactId = await findSubjectByEmailWithIndex(em, scope, email).catch(() => null);
    if (!contactId) {
        const commandBus = container.resolve<CommandBus>('commandBus');
        const created = await commandBus.execute<Record<string, unknown>, {
            entityId: string;
        }>('customers.people.create', {
            input: {
                ...scope,
                firstName: payload.firstName || 'Subscriber',
                lastName: payload.lastName || email.split('@')[0] || 'Contact',
                primaryEmail: email,
                source: `marketing_form:${form.slug}`,
            },
            ctx: buildCampaignCommandContext(container, scope),
        }).catch(() => null);
        contactId = created?.result?.entityId ?? null;
    }
    submission.contactId = contactId;
    submission.status = 'completed';
    submission.confirmedAt = new Date();
    if (contactId)
        await upsertEmailIndex(em, scope, contactId, email).catch(() => undefined);
    if (form.staticListId && contactId) {
        const hash = emailHash(email);
        const existing = await em.findOne(MarketingStaticListMember, { ...scope, listId: form.staticListId, normalizedEmailHash: hash });
        if (!existing) {
            em.persist(em.create(MarketingStaticListMember, {
                ...scope,
                listId: form.staticListId,
                contactId,
                email,
                normalizedEmailHash: hash,
                consentStatus: form.doubleOptInEnabled ? 'subscribed' : 'pending',
                consentSource: `form:${form.slug}`,
            }));
        }
    }
    await em.flush();
    await emitMarketingAutomationEvent('marketing_automation.form.submitted', {
        id: submission.id,
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
    }, { persistent: true });
}
