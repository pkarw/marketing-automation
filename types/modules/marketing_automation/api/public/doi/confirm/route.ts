import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingDoiToken, MarketingForm, MarketingFormSubmission } from "../../../../data/entities.js";
import { completeSubmission } from "../../forms/[slug]/submit/route.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
export const metadata = { GET: { requireAuth: false } };
export async function GET(req: Request) {
    const token = new URL(req.url).searchParams.get('token') ?? '';
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'doi-confirm',
        credential: new URL(req.url).searchParams.get('token'),
        errorMessage: 'Too many confirmation attempts',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    if (!token)
        return NextResponse.json({ ok: false }, { status: 400 });
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const em = container.resolve<EntityManager>('em');
    // Cross-tenant token lookup: the public confirmation URL carries only the hash.
    const located = await findOneWithDecryption(em, MarketingDoiToken, { tokenHash }, { fields: ['id', 'tenantId', 'organizationId'] }, { tenantId: null, organizationId: null });
    if (!located)
        return NextResponse.json({ ok: false, expired: true }, { status: 410 });
    const decryptScope = { tenantId: located.tenantId, organizationId: located.organizationId };
    const row = await findOneWithDecryption(em, MarketingDoiToken, { id: located.id, ...decryptScope }, undefined, decryptScope);
    if (!row || row.consumedAt || row.expiresAt.getTime() < Date.now()) {
        return NextResponse.json({ ok: false, expired: true }, { status: 410 });
    }
    const submission = await findOneWithDecryption(em, MarketingFormSubmission, { id: row.submissionId, tenantId: row.tenantId, organizationId: row.organizationId }, undefined, decryptScope);
    const form = submission ? await findOneWithDecryption(em, MarketingForm, { id: submission.formId, tenantId: row.tenantId, organizationId: row.organizationId }, undefined, { tenantId: row.tenantId, organizationId: row.organizationId }) : null;
    if (!submission || !form)
        return NextResponse.json({ ok: false }, { status: 404 });
    row.consumedAt = new Date();
    const scope = { tenantId: row.tenantId, organizationId: row.organizationId };
    const payload = submission.payload as {
        firstName?: string;
        lastName?: string;
    };
    await completeSubmission(container, em, scope, form, submission, row.email, payload);
    await emitMarketingAutomationEvent('marketing_automation.doi.confirmed', {
        id: submission.id,
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
    }, { persistent: true });
    if (form.redirectUrl)
        return NextResponse.redirect(form.redirectUrl);
    return NextResponse.json({ ok: true, message: form.thankYouMessage ?? 'Confirmed' });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read public/doi/confirm",
    methods: {
        GET: {
            summary: "Read public/doi/confirm",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
