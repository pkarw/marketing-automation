import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { loadRevenueAttribution, loadRevenueDetails } from "../lib/analytics/revenue.js";
import { DEFAULT_ATTRIBUTION_CONFIG } from "../lib/attribution-config.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { MarketingRfmSnapshot } from "../data/entities.js";
import { RFM_GROUPS } from "../lib/engine/rfm-groups.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const marketingAnalyticsAiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.get_revenue_attribution',
        description: 'Reads True Net Paid vs Gross, B2C orders vs B2B won deals, and the attribution model. Read-only.',
        inputSchema: z.object({
            model: z.enum(['first_touch', 'last_touch', 'linear']).optional(),
            stream: z.enum(['split', 'orders', 'deals']).optional(),
            revenueMode: z.enum(['net_paid', 'gross_placed']).optional(),
        }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                model?: 'first_touch' | 'last_touch' | 'linear';
                stream?: 'split' | 'orders' | 'deals';
                revenueMode?: 'net_paid' | 'gross_placed';
            };
            const to = new Date();
            const from = new Date(to.getTime() - 30 * 86400000);
            return loadRevenueAttribution(em, scope, {
                model: typed.model ?? DEFAULT_ATTRIBUTION_CONFIG.model,
                from,
                to,
                stream: typed.stream ?? 'split',
                revenueMode: typed.revenueMode ?? 'net_paid',
            }, context.container);
        },
    },
    {
        name: 'marketing_automation.get_attribution_details',
        description: 'Lists attributed orders or deals and touchpoint weights for one source. Read-only.',
        inputSchema: z.object({ sourceType: z.string().min(1), sourceId: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.runs.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                sourceType: string;
                sourceId: string;
            };
            const to = new Date();
            return loadRevenueDetails(em, scope, typed.sourceType, typed.sourceId, {
                model: 'last_touch',
                from: new Date(to.getTime() - 30 * 86400000),
                to,
                stream: 'split',
                revenueMode: 'net_paid',
            }, context.container);
        },
    },
    {
        name: 'marketing_automation.get_ab_revenue_comparison',
        description: 'Compares broadcast A/B variants by True Net Paid revenue. Does not apply a winner.',
        inputSchema: z.object({ campaignId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.runs.view'],
        async handler(input) {
            return { campaignId: (input as {
                    campaignId: string;
                }).campaignId, note: 'Open the broadcast results screen for live variant revenue. Applying a winner is a human action.' };
        },
    },
    {
        name: 'marketing_automation.list_rfm_segments',
        description: 'Returns RFM group counts and recent transitions. Works on small datasets. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const rows = await findWithDecryption(em, MarketingRfmSnapshot, scope, undefined, scope);
            const counts: Record<string, number> = Object.fromEntries(RFM_GROUPS.map((group) => [group, 0]));
            let transitions = 0;
            const since = Date.now() - 30 * 86400000;
            for (const row of rows) {
                counts[row.currentGroup] = (counts[row.currentGroup] ?? 0) + 1;
                if (row.previousGroup && row.changedAt.getTime() >= since)
                    transitions += 1;
            }
            return { counts, transitionsLast30Days: transitions, buyerCount: rows.length };
        },
    },
];
