import { NextResponse } from "next/server";
import { z } from "zod";
import { MarketingCampaign } from "../../../../data/entities.js";
import { sendTestMessageToCaller } from "../../../../lib/dispatcher.js";
import { resolveMarketingRouteContext } from "../../../../lib/scope.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.test_dispatch'] },
};
const bodySchema = z.object({
    stepId: z.string().min(1).optional(),
});
/**
 * Real test send: ALWAYS delivers exclusively to the authenticated caller's
 * session email address — never accepts an arbitrary target email in the body.
 */
export async function POST(req: Request, context: {
    params: Promise<{
        id: string;
    }>;
}) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { auth, em, scope, dispose } = resolved.ctx;
    try {
        const callerEmail = typeof auth.email === 'string' && auth.email.includes('@') ? auth.email : null;
        if (!callerEmail) {
            return NextResponse.json({ error: 'Session email required for test send' }, { status: 400 });
        }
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
        const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
        const stepId = parsed.success ? parsed.data.stepId : undefined;
        try {
            const result = await sendTestMessageToCaller(em, scope, campaign, callerEmail, stepId);
            return NextResponse.json(result);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Test send failed';
            const isMissingChannel = /channel|transport|smtp|resend|provider/i.test(message);
            return NextResponse.json({
                error: isMissingChannel ? 'marketing_automation.errors.emailChannelMissing' : message,
            }, { status: isMissingChannel ? 400 : 502 });
        }
    }
    finally {
        await dispose();
    }
}
