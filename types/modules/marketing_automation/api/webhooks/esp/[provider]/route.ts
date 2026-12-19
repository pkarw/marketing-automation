import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingEmailIndex, MarketingEmailSuppression, MarketingEspEvent } from "../../../../data/entities.js";
import { providerSecret, verifyHmacSha256 } from "../../../../lib/esp/verify.js";
import { parseEspPayload } from "../../../../lib/esp/parse-payload.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { emailHash } from "../../../../lib/lists/import-plan.js";
import { marketingEmailHashCandidates } from "../../../../lib/email-lookup.js";
import { computeEmailHmac, emailIndexSecrets } from "../../../../lib/email-index.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
export const metadata = { POST: { requireAuth: false } };
function readProvider(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] ?? '';
}
async function resolveScope(em: EntityManager, email: string, hinted: {
    tenantId: string | null;
    organizationId: string | null;
}): Promise<{
    tenantId: string;
    organizationId: string;
} | null> {
    if (hinted.tenantId && hinted.organizationId) {
        return { tenantId: hinted.tenantId, organizationId: hinted.organizationId };
    }
    if (!email)
        return null;
    const secrets = emailIndexSecrets();
    for (const secret of secrets) {
        const hmac = computeEmailHmac(email, secret);
        const row = await em.findOne(MarketingEmailIndex, { emailHmac: hmac });
        if (row)
            return { tenantId: row.tenantId, organizationId: row.organizationId };
    }
    return null;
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
    const parsed = parseEspPayload(provider, body, req.headers);
    if (parsed.subscriptionUrl) {
        const subscribeUrl = parsed.subscriptionUrl;
        if (!subscribeUrl.startsWith('https://sns.') || !subscribeUrl.includes('.amazonaws.com/')) {
            return NextResponse.json({ error: 'Invalid subscription url' }, { status: 400 });
        }
        await fetch(subscribeUrl, { method: 'GET' }).catch(() => undefined);
        return NextResponse.json({ ok: true, confirmed: true });
    }
    const em = container.resolve<EntityManager>('em');
    const scope = await resolveScope(em, parsed.email, { tenantId: parsed.tenantId, organizationId: parsed.organizationId });
    if (!scope)
        return NextResponse.json({ ok: true });
    const eventKey = parsed.eventKey ?? createHash('sha256').update(raw).digest('hex');
    const seen = await em.findOne(MarketingEspEvent, { ...scope, provider, eventKey });
    if (seen)
        return NextResponse.json({ ok: true, duplicate: true });
    em.persist(em.create(MarketingEspEvent, { ...scope, provider, eventKey, kind: parsed.kind }));
    if ((parsed.kind === 'hard_bounce' || parsed.kind === 'spam_complaint') && parsed.email) {
        const hash = emailHash(parsed.email);
        const existing = await em.findOne(MarketingEmailSuppression, { ...scope, emailHash: { $in: marketingEmailHashCandidates(parsed.email) } });
        if (!existing) {
            em.persist(em.create(MarketingEmailSuppression, { ...scope, emailHash: hash, reason: parsed.kind, source: provider }));
        }
        await emitMarketingAutomationEvent(parsed.kind === 'spam_complaint' ? 'marketing_automation.email.complained' : 'marketing_automation.email.bounced', { id: eventKey, tenantId: scope.tenantId, organizationId: scope.organizationId }, { persistent: true });
    }
    await em.flush();
    return NextResponse.json({ ok: true });
}
