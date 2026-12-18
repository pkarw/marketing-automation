import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingEmailSuppression, MarketingEspEvent } from "../../../../data/entities.js";
import { providerSecret, verifyHmacSha256 } from "../../../../lib/esp/verify.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { emailHash } from "../../../../lib/lists/import-plan.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
export const metadata = { POST: { requireAuth: false } };
function readProvider(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] ?? '';
}
export async function POST(req: Request) {
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'esp-webhook',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many webhook deliveries',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const provider = readProvider(req);
    if (!['resend', 'postmark', 'ses'].includes(provider)) {
        return NextResponse.json({ error: 'Unknown provider' }, { status: 404 });
    }
    const raw = await req.text();
    const secret = providerSecret(provider);
    const signature = req.headers.get('x-signature') ?? req.headers.get('svix-signature') ?? req.headers.get('x-postmark-signature');
    if (provider !== 'ses' && !verifyHmacSha256(secret ?? '', raw, signature)) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
    let body: Record<string, unknown> = {};
    try {
        body = JSON.parse(raw) as Record<string, unknown>;
    }
    catch {
        return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
    }
    if (provider === 'ses' && body.Type === 'SubscriptionConfirmation') {
        const subscribeUrl = typeof body.SubscribeURL === 'string' ? body.SubscribeURL : '';
        if (!subscribeUrl.startsWith('https://sns.') || !subscribeUrl.includes('.amazonaws.com/')) {
            return NextResponse.json({ error: 'Invalid subscription url' }, { status: 400 });
        }
        await fetch(subscribeUrl, { method: 'GET' }).catch(() => undefined);
        return NextResponse.json({ ok: true, confirmed: true });
    }
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId : req.headers.get('x-tenant-id') ?? '';
    const organizationId = typeof body.organizationId === 'string' ? body.organizationId : req.headers.get('x-organization-id') ?? '';
    if (!tenantId || !organizationId)
        return NextResponse.json({ ok: true });
    const email = typeof body.email === 'string' ? body.email : '';
    const type = String(body.type ?? body.event ?? '');
    const kind = /complaint/i.test(type) ? 'spam_complaint' : /bounce/i.test(type) ? 'hard_bounce' : 'other';
    const eventKey = typeof body.id === 'string' ? body.id : createHash('sha256').update(raw).digest('hex');
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId, organizationId };
    const seen = await em.findOne(MarketingEspEvent, { ...scope, provider, eventKey });
    if (seen)
        return NextResponse.json({ ok: true, duplicate: true });
    em.persist(em.create(MarketingEspEvent, { ...scope, provider, eventKey, kind }));
    if ((kind === 'hard_bounce' || kind === 'spam_complaint') && email) {
        const hash = emailHash(email);
        const existing = await em.findOne(MarketingEmailSuppression, { ...scope, emailHash: hash });
        if (!existing) {
            em.persist(em.create(MarketingEmailSuppression, { ...scope, emailHash: hash, reason: kind, source: provider }));
        }
        await emitMarketingAutomationEvent(kind === 'spam_complaint' ? 'marketing_automation.email.complained' : 'marketing_automation.email.bounced', { id: eventKey, tenantId, organizationId }, { persistent: true });
    }
    await em.flush();
    return NextResponse.json({ ok: true });
}
