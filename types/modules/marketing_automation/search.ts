import type { SearchBuildContext, SearchIndexSource, SearchModuleConfig, SearchResultPresenter, } from "@open-mercato/shared/modules/search";
import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server";
import { MarketingCampaign, MarketingContentBlock, MarketingEmailTemplate, MarketingForm, MarketingGrowthRecommendation, MarketingHoldoutGroup, MarketingInboundHook, MarketingQuizConfig, MarketingScoreRule, MarketingSegment, MarketingStaticList, } from "./data/entities.js";
import { isLiveRecord, loadSearchRecord, recordText } from "./lib/search-records.js";
/**
 * Staff-authored marketing records that are safe to index.
 *
 * Encrypted PII and secret-bearing entities (list members, form submissions, quiz sessions,
 * portal messages, ad-sync connections, GDPR exports) are omitted on purpose. Indexing uses
 * decrypted, tenant-and-organization-scoped reads and never copies HTML bodies, hook secrets
 * or customer identifiers into searchable text.
 */
function presenter(title: string, subtitle?: string): SearchResultPresenter {
    return subtitle ? { title, subtitle } : { title };
}
function source(lines: Array<string | null>, result: SearchResultPresenter, record: Record<string, unknown>): SearchIndexSource | null {
    const text = lines.filter((line): line is string => Boolean(line && line.trim()));
    if (!text.length)
        return null;
    return { text, presenter: result, checksumSource: { id: record.id, updatedAt: record.updatedAt ?? record.updated_at ?? null } };
}
async function translate(key: string, fallback: string): Promise<string> {
    try {
        const { t } = await resolveTranslations();
        return t(key, fallback);
    }
    catch {
        return fallback;
    }
}
async function namedSource(ctx: SearchBuildContext, entity: {
    new (): {
        id: string;
        tenantId: string;
        organizationId: string;
    };
}, titleKeys: string[], subtitleKeys: string[], badgeKey: string, badgeFallback: string): Promise<SearchIndexSource | null> {
    const record = await loadSearchRecord(ctx, entity);
    if (!isLiveRecord(record))
        return null;
    const title = recordText(record, ...titleKeys) ?? recordText(record, 'id');
    if (!title)
        return null;
    const subtitle = recordText(record, ...subtitleKeys) ?? await translate(badgeKey, badgeFallback);
    return source([title, subtitle, recordText(record, 'description')], presenter(title, subtitle), record);
}
const searchConfig: SearchModuleConfig = {
    defaultStrategies: ['tokens', 'fulltext'],
    entities: [
        {
            entityId: 'marketing_automation:marketing_campaigns',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 8,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingCampaign, ['name'], ['description', 'mode'], 'marketing_automation.search.campaign', 'Campaign'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingCampaign);
                const title = recordText(record, 'name') ?? 'Campaign';
                return presenter(title, await translate('marketing_automation.search.campaign', 'Campaign'));
            },
            resolveUrl: (ctx) => {
                const id = recordText(ctx.record, 'id');
                return id ? `/backend/marketing/campaigns/${id}` : '/backend/marketing/campaigns';
            },
            fieldPolicy: {
                searchable: ['name', 'description'],
                excluded: ['definition', 'broadcastConfig', 'broadcast_config'],
            },
        },
        {
            entityId: 'marketing_automation:marketing_segments',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 6,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingSegment, ['name', 'slug'], ['slug'], 'marketing_automation.search.segment', 'Segment'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingSegment);
                return presenter(recordText(record, 'name') ?? 'Segment', recordText(record, 'slug') ?? undefined);
            },
            resolveUrl: () => '/backend/marketing/segments',
            fieldPolicy: { searchable: ['name', 'slug', 'description'], excluded: ['expression'] },
        },
        {
            entityId: 'marketing_automation:marketing_content_blocks',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 4,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingContentBlock, ['name', 'key'], ['key'], 'marketing_automation.search.contentBlock', 'Content block'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingContentBlock);
                return presenter(recordText(record, 'name') ?? 'Content block', recordText(record, 'key') ?? undefined);
            },
            resolveUrl: () => '/backend/marketing/content-blocks',
            fieldPolicy: { searchable: ['name', 'key'], excluded: ['html'] },
        },
        {
            entityId: 'marketing_automation:marketing_score_rules',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 4,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingScoreRule, ['name'], ['description'], 'marketing_automation.search.scoreRule', 'Score rule'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingScoreRule);
                return presenter(recordText(record, 'name') ?? 'Score rule');
            },
            resolveUrl: () => '/backend/marketing/score-rules',
            fieldPolicy: { searchable: ['name', 'description'], excluded: ['expression'] },
        },
        {
            entityId: 'marketing_automation:marketing_forms',
            aclFeatures: ['marketing_automation.forms.manage'],
            enabled: true,
            priority: 5,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingForm, ['title', 'slug'], ['slug'], 'marketing_automation.search.form', 'Form'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingForm);
                return presenter(recordText(record, 'title') ?? 'Form', recordText(record, 'slug') ?? undefined);
            },
            resolveUrl: (ctx) => {
                const id = recordText(ctx.record, 'id');
                return id ? `/backend/marketing/forms/${id}` : '/backend/marketing/forms';
            },
            fieldPolicy: { searchable: ['title', 'slug', 'description'], excluded: ['fields', 'consentText', 'consent_text'] },
        },
        {
            entityId: 'marketing_automation:marketing_quiz_configs',
            aclFeatures: ['marketing_automation.forms.manage'],
            enabled: true,
            priority: 5,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingQuizConfig, ['title', 'slug'], ['slug'], 'marketing_automation.search.quiz', 'Quiz'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingQuizConfig);
                return presenter(recordText(record, 'title') ?? 'Quiz', recordText(record, 'slug') ?? undefined);
            },
            resolveUrl: (ctx) => {
                const id = recordText(ctx.record, 'id');
                return id ? `/backend/marketing/quizzes/${id}` : '/backend/marketing/quizzes';
            },
            fieldPolicy: {
                searchable: ['title', 'slug'],
                excluded: ['fieldMappings', 'field_mappings', 'recommendationRules', 'recommendation_rules', 'displayConfig', 'display_config', 'couponConfig', 'coupon_config'],
            },
        },
        {
            entityId: 'marketing_automation:marketing_email_templates',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 4,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingEmailTemplate, ['name', 'key'], ['key'], 'marketing_automation.search.emailTemplate', 'Email template'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingEmailTemplate);
                return presenter(recordText(record, 'name') ?? 'Email template');
            },
            resolveUrl: (ctx) => {
                const id = recordText(ctx.record, 'id');
                return id ? `/backend/marketing/email-templates/${id}` : '/backend/marketing/email-templates';
            },
            fieldPolicy: { searchable: ['name', 'key'], excluded: ['document'] },
        },
        {
            entityId: 'marketing_automation:marketing_static_lists',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 4,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingStaticList, ['name'], ['description'], 'marketing_automation.search.list', 'Static list'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingStaticList);
                return presenter(recordText(record, 'name') ?? 'Static list');
            },
            resolveUrl: (ctx) => {
                const id = recordText(ctx.record, 'id');
                return id ? `/backend/marketing/lists/${id}` : '/backend/marketing/lists';
            },
            fieldPolicy: { searchable: ['name', 'description'] },
        },
        {
            entityId: 'marketing_automation:marketing_inbound_hooks',
            aclFeatures: ['marketing_automation.campaigns.view'],
            enabled: true,
            priority: 3,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingInboundHook, ['name'], ['lastOutcome', 'last_outcome'], 'marketing_automation.search.inboundHook', 'Inbound hook'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingInboundHook);
                return presenter(recordText(record, 'name') ?? 'Inbound hook');
            },
            resolveUrl: () => '/backend/marketing/inbound-hooks',
            fieldPolicy: { searchable: ['name'], excluded: ['signingSecret', 'signing_secret'] },
        },
        {
            entityId: 'marketing_automation:marketing_holdout_groups',
            aclFeatures: ['marketing_automation.analytics.view'],
            enabled: true,
            priority: 3,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingHoldoutGroup, ['name'], ['scope'], 'marketing_automation.search.holdout', 'Holdout'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingHoldoutGroup);
                return presenter(recordText(record, 'name') ?? 'Holdout');
            },
            resolveUrl: () => '/backend/marketing/experiments',
            fieldPolicy: { searchable: ['name'] },
        },
        {
            entityId: 'marketing_automation:marketing_growth_recommendations',
            aclFeatures: ['marketing_automation.growth.view'],
            enabled: true,
            priority: 3,
            shouldIndex: (ctx) => isLiveRecord(ctx.record),
            buildSource: (ctx) => namedSource(ctx, MarketingGrowthRecommendation, ['title'], ['kind'], 'marketing_automation.search.growth', 'Growth briefing'),
            formatResult: async (ctx) => {
                const record = await loadSearchRecord(ctx, MarketingGrowthRecommendation);
                return presenter(recordText(record, 'title') ?? 'Growth briefing');
            },
            resolveUrl: () => '/backend/marketing/growth-briefings',
            fieldPolicy: { searchable: ['title', 'kind'], excluded: ['evidence', 'plan'] },
        },
    ],
};
export default searchConfig;
export const config = searchConfig;
