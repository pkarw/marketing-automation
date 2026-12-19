import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { emailDocumentSchema } from "../../../lib/email/schema.js";
import { loadScopedBrandKit } from "../../../lib/email/brand-kit.js";
import { compileEmailDocument, resolveDocumentLocale } from "../../../lib/email/compile-document.js";
import { mayReadSubjectPii } from "../../shared.js";
import { buildSubjectDocument } from "../../../lib/subject-document.js";
import { loadTierThresholds } from "../../../lib/tiers.js";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    document: z.unknown(),
    locale: z.string().max(20).optional(),
    subjectEntityId: z.string().uuid().optional(),
    variantId: z.string().max(40).optional(),
    variantSubject: z.string().max(500).optional(),
    preheader: z.string().max(300).optional(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid preview', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const document = emailDocumentSchema.safeParse(parsed.data.document);
    if (!document.success) {
        return NextResponse.json({ error: 'Invalid email document', code: 'marketing_automation.validation.invalidPayload', issues: document.error.issues.slice(0, 8) }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const brandKit = await loadScopedBrandKit(em, scope);
    let customerLocale = parsed.data.locale ?? null;
    if (parsed.data.subjectEntityId && await mayReadSubjectPii(container, auth)) {
        const tiers = await loadTierThresholds(container, scope);
        const subject = await buildSubjectDocument(em, parsed.data.subjectEntityId, scope, {}, new Date(), { tierThresholds: tiers });
        customerLocale = customerLocale ?? subject.customer?.locale ?? null;
    }
    const resolved = resolveDocumentLocale({
        document: document.data,
        customerLocale,
        brandDefaultLocale: document.data.defaultLocale,
    });
    const compiled = compileEmailDocument({
        document: document.data,
        brandKit,
        sections: resolved.sections,
        bodyHtml: resolved.bodyHtml,
        preheader: parsed.data.preheader ?? resolved.preheader,
    });
    return NextResponse.json({
        html: compiled.html,
        warnings: compiled.warnings,
        subject: parsed.data.variantSubject ?? resolved.subject ?? null,
        locale: resolved.locale,
        variantId: parsed.data.variantId ?? null,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run emails/preview",
    methods: {
        POST: {
            summary: "Create or run emails/preview",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
