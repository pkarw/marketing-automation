import { NextResponse } from "next/server";
import { listStepDefinitions } from "../../lib/engine/steps.js";
import { EVENT_TRIGGER_CATALOG, SWEEP_SOURCE_CATALOG } from "../../lib/engine/triggers.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
const AUDIENCE_FIELDS = [
    { path: 'tags', type: 'array', labelKey: 'marketing_automation.audience.field.tags' },
    { path: 'orders.count', type: 'number', labelKey: 'marketing_automation.audience.field.orders.count' },
    { path: 'orders.totalGross', type: 'number', labelKey: 'marketing_automation.audience.field.orders.totalGross' },
    { path: 'orders.daysSinceLast', type: 'number', labelKey: 'marketing_automation.audience.field.orders.daysSinceLast' },
    { path: 'orders.skus', type: 'array', labelKey: 'marketing_automation.audience.field.orders.skus' },
    { path: 'score.points', type: 'number', labelKey: 'marketing_automation.audience.field.score.points' },
    { path: 'score.tier', type: 'string', labelKey: 'marketing_automation.audience.field.score.tier' },
    { path: 'score.tierRank', type: 'number', labelKey: 'marketing_automation.audience.field.score.tierRank' },
    { path: 'survey.nps', type: 'number', labelKey: 'marketing_automation.audience.field.survey.nps' },
    { path: 'segments', type: 'array', labelKey: 'marketing_automation.audience.field.segments' },
    { path: 'address.country', type: 'string', labelKey: 'marketing_automation.audience.field.address.country' },
    { path: 'address.city', type: 'string', labelKey: 'marketing_automation.audience.field.address.city' },
];
export async function GET(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { dispose } = resolved.ctx;
    try {
        return NextResponse.json({
            triggers: EVENT_TRIGGER_CATALOG,
            sweepSources: SWEEP_SOURCE_CATALOG,
            steps: listStepDefinitions(),
            audienceFields: AUDIENCE_FIELDS,
        });
    }
    finally {
        await dispose();
    }
}
