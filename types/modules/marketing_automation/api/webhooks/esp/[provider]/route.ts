import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { deferAfterTransactionCommit } from "@open-mercato/shared/lib/db/afterCommit";
import { isUniqueViolation } from "@open-mercato/shared/lib/db/pg-errors";
import { markPrimarySticky } from "@open-mercato/shared/lib/db/read-routing";
import { MarketingEmailIndex, MarketingEmailSuppression, MarketingEspEvent } from "../../../../data/entities.js";
import { providerSecret, verifyHmacSha256 } from "../../../../lib/esp/verify.js";
import { parseEspPayload } from "../../../../lib/esp/parse-payload.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { emailHash, marketingEmailHashCandidates } from "../../../../lib/email-lookup.js";
import { computeEmailHmac, emailIndexSecrets } from "../../../../lib/email-index.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
import { readBoundedText } from "../../../../lib/bounded-json.js";
import { confirmSnsSubscription, SnsVerifyError, verifySnsMessage } from "../../../../lib/sns-verify.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const metadata = { POST: { requireAuth: false } };
function readProvider(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] ?? '';
}
/**
 * Tenant and organization come from the email index (or a previously recorded send),
 * never from tenant or organization identifiers on the webhook payload. An
 * unauthenticated caller who can guess a victim address must not be able to write
 * a suppression into another tenant.
 */
async function resolveScope(em: EntityManager, email: string): Promise<{
    tenantId: string;
    organizationId: string;
} | null> {
    if (!email)
        return null;
    const secrets = emailIndexSecrets();
    for (const secret of secrets) {
        const hmac = computeEmailHmac(email, secret);
        // Cross-tenant email-index resolution: the webhook payload is untrusted for tenant/org.
        const row = await findOneWithDecryption(em, MarketingEmailIndex, { emailHmac: hmac }, undefined, { tenantId: null, organizationId: null });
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
    const bounded = await readBoundedText(req);
    if (!bounded.ok)
        return bounded.response;
    const raw = bounded.text;
    let body: Record<string, unknown> = {};
    try {
        body = JSON.parse(raw) as Record<string, unknown>;
    }
    catch {
        return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
    }
    const logRejectedWebhook = async (hmacStatus: 'invalid' | 'missing') => {
        try {
            const parsed = parseEspPayload(provider, body, req.headers);
            const rootEm = container.resolve<EntityManager>('em');
            const em = typeof rootEm.fork === 'function' ? rootEm.fork() : rootEm;
            const scope = await resolveScope(em, parsed.email);
            const { recordEspWebhookLog } = await import("../../../../lib/esp-webhook-log.js");
            await recordEspWebhookLog(em, scope, {
                provider,
                hmacStatus,
                eventType: parsed.kind ?? null,
                httpStatus: 401,
                rawErrorCode: 'HMAC_FAIL',
                payload: body,
            });
        }
        catch {
            // Diagnostics must never change the webhook auth outcome.
        }
    };
    if (provider === 'ses') {
        try {
            await verifySnsMessage(body);
        }
        catch (error) {
            const status = error instanceof SnsVerifyError ? 401 : 401;
            await logRejectedWebhook('invalid');
            return NextResponse.json({ error: 'Invalid signature' }, { status });
        }
    }
    else {
        const secret = providerSecret(provider);
        const signature = req.headers.get('x-signature') ?? req.headers.get('svix-signature') ?? req.headers.get('x-postmark-signature');
        if (!verifyHmacSha256(secret ?? '', raw, signature)) {
            await logRejectedWebhook(signature ? 'invalid' : 'missing');
            return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
        }
    }
    const parsed = parseEspPayload(provider, body, req.headers);
    if (parsed.subscriptionUrl) {
        try {
            await confirmSnsSubscription(parsed.subscriptionUrl);
        }
        catch {
            return NextResponse.json({ error: 'Invalid subscription url' }, { status: 400 });
        }
        return NextResponse.json({ ok: true, confirmed: true });
    }
    const rootEm = container.resolve<EntityManager>('em');
    const em = typeof rootEm.fork === 'function' ? rootEm.fork() : rootEm;
    const scope = await resolveScope(em, parsed.email);
    const { recordEspWebhookLog } = await import("../../../../lib/esp-webhook-log.js");
    await recordEspWebhookLog(em, scope, {
        provider,
        hmacStatus: 'valid',
        eventType: parsed.kind ?? null,
        httpStatus: scope ? 200 : 200,
        rawErrorCode: parsed.kind ?? null,
        payload: body,
    });
    if (!scope)
        return NextResponse.json({ ok: true });
    const eventKey = parsed.eventKey ?? createHash('sha256').update(raw).digest('hex');
    try {
        const duplicate = await em.transactional(async (tx) => {
            const seen = await findOneWithDecryption(tx, MarketingEspEvent, { ...scope, provider, eventKey }, undefined, scope);
            if (seen)
                return true;
            tx.persist(tx.create(MarketingEspEvent, { ...scope, provider, eventKey, kind: parsed.kind }));
            if ((parsed.kind === 'hard_bounce' || parsed.kind === 'spam_complaint') && parsed.email) {
                const hash = emailHash(parsed.email);
                const existing = await findOneWithDecryption(tx, MarketingEmailSuppression, { ...scope, emailHash: { $in: marketingEmailHashCandidates(parsed.email) } }, undefined, scope);
                if (!existing) {
                    tx.persist(tx.create(MarketingEmailSuppression, { ...scope, emailHash: hash, reason: parsed.kind, source: provider }));
                }
                await deferAfterTransactionCommit(tx, async () => {
                    await emitMarketingAutomationEvent(parsed.kind === 'spam_complaint' ? 'marketing_automation.email.complained' : 'marketing_automation.email.bounced', { id: eventKey, tenantId: scope.tenantId, organizationId: scope.organizationId }, { persistent: true });
                });
            }
            await tx.flush();
            return false;
        });
        markPrimarySticky();
        if (duplicate)
            return NextResponse.json({ ok: true, duplicate: true });
        return NextResponse.json({ ok: true });
    }
    catch (error) {
        if (isUniqueViolation(error)) {
            return NextResponse.json({ ok: true, duplicate: true });
        }
        throw error;
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run webhooks/esp/provider",
    pathParams: z.object({ "provider": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Create or run webhooks/esp/provider",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
