import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingIssuedCoupon, MarketingPortalMessage, MarketingContactPreference } from "../data/entities.js";
import { listActivePromotions } from "../lib/coupons.js";
import { attributeCoupons } from "../lib/engine/coupon-attribution.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
export const marketingCommerceAiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.promotions.list',
        description: 'Lists active promotions for a coupon step. Read-only.',
        inputSchema: z.object({ search: z.string().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return { items: await listActivePromotions(em, scope, (input as {
                    search?: string;
                }).search ?? '') };
        },
    },
    {
        name: 'marketing_automation.revenue.coupons',
        description: 'Reads 1:1 coupon attribution. Read-only.',
        inputSchema: z.object({ campaignId: z.string().uuid().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const campaignId = (input as {
                campaignId?: string;
            }).campaignId;
            const rows = await findWithDecryption(em, MarketingIssuedCoupon, campaignId ? { ...scope, campaignId } : scope, undefined, scope);
            return attributeCoupons(rows.map((row) => ({
                campaignId: row.campaignId,
                promotionId: row.promotionId ?? null,
                redeemedAt: row.redeemedAt ?? null,
                issuedAt: row.createdAt,
                discountAmount: Number(row.discountAmount ?? 0),
                orderNet: 0,
                refunded: 0,
            })), []);
        },
    },
    {
        name: 'marketing_automation.media.search',
        description: 'Searches the attachments library by name. Read-only.',
        inputSchema: z.object({ search: z.string().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            requireToolScope(context);
            return { reviewUrl: '/backend/marketing/email-templates', search: (input as {
                    search?: string;
                }).search ?? '', note: 'Open the media picker in Email Studio to choose an image.' };
        },
    },
    {
        name: 'marketing_automation.portal_messages.list',
        description: 'Lists portal messages and their dismissals. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const rows = await findWithDecryption(em, MarketingPortalMessage, scope, { limit: 50, orderBy: { createdAt: 'DESC' } }, scope);
            return {
                items: rows.map((row) => ({
                    id: row.id,
                    title: row.title,
                    impressions: row.impressions,
                    clickedAt: row.clickedAt?.toISOString() ?? null,
                    dismissedAt: row.dismissedAt?.toISOString() ?? null,
                })),
            };
        },
    },
    {
        name: 'marketing_automation.preferences.get_contact',
        description: 'Reads consent, topics and snooze for one contact. Read-only.',
        inputSchema: z.object({ subjectEntityId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const row = await findOneWithDecryption(em, MarketingContactPreference, { ...scope, subjectEntityId: (input as {
                    subjectEntityId: string;
                }).subjectEntityId }, undefined, scope);
            return {
                consentPortal: row?.consentPortal ?? null,
                snoozedUntil: row?.snoozedUntil?.toISOString() ?? null,
                preferredLocale: row?.preferredLocale ?? row?.locale ?? null,
                subscribedTopicListIds: row?.subscribedTopicListIds ?? [],
            };
        },
    },
];
