import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { ORGANIZATIONS } from "../../../lib/external/tables.js";
import { findSubjectByEmailWithIndex } from "../../../lib/email-index.js";
import { startBackInStockWatch } from "../../../lib/back-in-stock.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../lib/rate-limit.js";
import { readBoundedBody } from "../../../lib/inbound.js";
export const metadata = {
    POST: { requireAuth: false },
};
const bodySchema = z.object({
    email: z.string().email(),
    sku: z.string().trim().min(1).max(120),
    currencyCode: z.string().trim().length(3),
    org: z.string().trim().min(1).max(80),
    catalogProductId: z.string().uuid().optional(),
    catalogVariantId: z.string().uuid().optional(),
    warehouseId: z.string().uuid().optional(),
    consent: z.boolean().optional(),
    notifyOnly: z.boolean().optional(),
});
export async function POST(req: Request) {
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'back-in-stock',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many requests',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const raw = await readBoundedBody(req, 8192);
    let payload: unknown = null;
    if (raw.ok && raw.text) {
        try {
            payload = JSON.parse(raw.text);
        }
        catch {
            return NextResponse.json({ ok: false, error: 'Invalid JSON body', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
        }
    }
    const parsed = bodySchema.safeParse(payload);
    if (!parsed.success) {
        return NextResponse.json({ ok: false, error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    if (parsed.data.notifyOnly !== true && parsed.data.consent !== true) {
        return NextResponse.json({ ok: false, error: 'Consent required', code: 'marketing_automation.validation.consentRequired' }, { status: 400 });
    }
    const em = container.resolve<EntityManager>('em');
    const orgs = await em.execute<Array<{
        id: string;
        tenant_id: string;
    }>>(`select id, tenant_id from ${ORGANIZATIONS} where slug = ? and is_active = true limit 1`, [parsed.data.org]);
    const org = orgs[0];
    if (!org)
        return NextResponse.json({ ok: true });
    const scope = { tenantId: org.tenant_id, organizationId: org.id };
    const subjectId = await findSubjectByEmailWithIndex(em, scope, parsed.data.email);
    if (!subjectId)
        return NextResponse.json({ ok: true });
    await startBackInStockWatch(em, scope, {
        subjectEntityId: subjectId,
        sku: parsed.data.sku,
        currencyCode: parsed.data.currencyCode.toUpperCase(),
        catalogProductId: parsed.data.catalogProductId ?? null,
        catalogVariantId: parsed.data.catalogVariantId ?? null,
        warehouseId: parsed.data.warehouseId ?? null,
    });
    return NextResponse.json({ ok: true });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run watches/back-in-stock",
    methods: {
        POST: {
            summary: "Create or run watches/back-in-stock",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
