import { NextResponse } from "next/server";
import { z } from "zod";
import { MarketingCampaign } from "../../../../data/entities.js";
import { previewCampaignForSubject } from "../../../../lib/dispatcher.js";
import { resolveMarketingRouteContext } from "../../../../lib/scope.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.test_dispatch'] },
};
const bodySchema = z.object({
    subjectEntityId: z.string().uuid(),
});
export async function POST(req: Request, context: {
    params: Promise<{
        id: string;
    }>;
}) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const { id } = await context.params;
        const campaign = await em.findOne(MarketingCampaign, {
            id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!campaign) {
            return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
        }
        const parsed = bodySchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid subjectEntityId', issues: parsed.error.issues }, { status: 400 });
        }
        const result = await previewCampaignForSubject(em, scope, campaign, parsed.data.subjectEntityId);
        return NextResponse.json(result);
    }
    finally {
        await dispose();
    }
}
