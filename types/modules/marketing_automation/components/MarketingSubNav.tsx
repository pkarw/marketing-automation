'use client';
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ensureMarketingAiUiPartsRegistered } from "../lib/ai/register-ui-parts.client.js";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Button } from "@open-mercato/ui/primitives/button";
export type SubNavItem = {
    href: string;
    labelKey: string;
    fallback: string;
    /** When set, the tab is active for this prefix as well as its own href. */
    match?: string[];
};
/**
 * The tabs that replaced twelve sidebar entries.
 *
 * The routes themselves did not move. This only groups the screens a marketer already had, and
 * hides a tab the current user cannot open by simply not being given it.
 */
export function MarketingSubNav({ items }: {
    items: SubNavItem[];
}) {
    const t = useT();
    const pathname = usePathname() ?? '';
    const [tripped, setTripped] = React.useState<Array<{
        id: string;
        name: string;
    }>>([]);
    const [aimd, setAimd] = React.useState<{
        state?: string;
        ratePercent?: number;
    } | null>(null);
    React.useEffect(() => { ensureMarketingAiUiPartsRegistered(); }, []);
    React.useEffect(() => {
        void apiCall<{
            tripped?: Array<{
                id: string;
                name: string;
            }>;
        }>('/api/marketing_automation/deliverability/sender-pools').then((result) => {
            if (result.ok && result.result?.tripped)
                setTripped(result.result.tripped);
        });
        void apiCall<{
            regulator?: {
                state?: string;
                ratePercent?: number;
            };
        }>('/api/marketing_automation/sla').then((result) => {
            if (result.ok && result.result?.regulator)
                setAimd(result.result.regulator);
        });
    }, []);
    return (<>
    {tripped.length > 0 ? (<Alert status="error" className="mb-3">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{t('marketing_automation.deliverability.circuitBreaker.banner', 'A marketing sender pool was paused after a bounce spike. Transactional mail is unaffected.')} {tripped[0]?.name}</span>
          <Button size="sm" variant="outline" asChild>
            <Link href="/backend/marketing/deliverability">{t('marketing_automation.deliverability.circuitBreaker.diagnose', 'Diagnose and resume')}</Link>
          </Button>
        </AlertDescription>
      </Alert>) : null}
    {aimd?.state === 'throttled' || aimd?.state === 'recovering' ? (<Alert status="warning" className="mb-3">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{t('marketing_automation.aimd.banner', 'AIMD slowed a channel after provider 429/5xx errors. Zero messages were lost.')} {aimd.ratePercent ?? 0}%</span>
          <Button size="sm" variant="outline" asChild>
            <Link href="/backend/marketing/sla">{t('marketing_automation.sla.nav', 'SLA console')}</Link>
          </Button>
        </AlertDescription>
      </Alert>) : null}
    <nav className="mb-4 flex flex-wrap gap-1 border-b border-border">
      {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                || (item.match ?? []).some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
            return (<Link key={item.href} href={item.href} className={[
                    'border-b-2 px-3 py-2 text-sm',
                    active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                ].join(' ')}>
            {t(item.labelKey, item.fallback)}
          </Link>);
        })}
    </nav>
    </>);
}
export const OVERVIEW_TABS: SubNavItem[] = [
    { href: '/backend/marketing/setup', labelKey: 'marketing_automation.nav.tab.setup', fallback: 'Getting started' },
    { href: '/backend/marketing/readiness', labelKey: 'marketing_automation.readiness.nav', fallback: 'Production readiness' },
    { href: '/backend/marketing/compliance', labelKey: 'marketing_automation.compliance.nav', fallback: 'Enterprise compliance and audit' },
    { href: '/backend/marketing/revenue', labelKey: 'marketing_automation.nav.tab.revenue', fallback: 'Revenue and ROI' },
    { href: '/backend/marketing/experiments', labelKey: 'marketing_automation.nav.tab.experiments', fallback: 'Experiments and holdout' },
    { href: '/backend/marketing/analytics/predictive', labelKey: 'marketing_automation.nav.tab.predictive', fallback: 'Cohorts and prediction' },
    { href: '/backend/marketing/growth-briefings', labelKey: 'marketing_automation.v08.growth.title', fallback: 'AI Growth Briefings' },
];
export const CAMPAIGNS_TABS: SubNavItem[] = [
    { href: '/backend/marketing/campaigns', labelKey: 'marketing_automation.nav.tab.campaigns', fallback: 'All campaigns' },
    { href: '/backend/marketing/approvals', labelKey: 'marketing_automation.nav.tab.approvals', fallback: 'Approvals', match: ['/backend/marketing/approvals'] },
    { href: '/backend/marketing/playbooks', labelKey: 'marketing_automation.playbooks.nav', fallback: 'Playbook gallery', match: ['/backend/marketing/playbooks'] },
];
export const AUDIENCE_TABS: SubNavItem[] = [
    { href: '/backend/marketing/segments', labelKey: 'marketing_automation.nav.tab.segments', fallback: 'Segments' },
    { href: '/backend/marketing/lists', labelKey: 'marketing_automation.nav.tab.lists', fallback: 'Static lists', match: ['/backend/marketing/lists'] },
    { href: '/backend/marketing/score-rules', labelKey: 'marketing_automation.nav.tab.scoring', fallback: 'Scoring and tiers' },
    { href: '/backend/marketing/consents', labelKey: 'marketing_automation.nav.tab.consents', fallback: 'Consent and suppression' },
    { href: '/backend/marketing/ad-sync', labelKey: 'marketing_automation.v09.adSync.nav', fallback: 'Ad audience sync' },
    { href: '/backend/marketing/migrations', labelKey: 'marketing_automation.migrations.nav', fallback: 'Data migration' },
];
export const ACQUISITION_TABS: SubNavItem[] = [
    { href: '/backend/marketing/forms', labelKey: 'marketing_automation.nav.tab.forms', fallback: 'Forms and quizzes', match: ['/backend/marketing/forms', '/backend/marketing/quizzes'] },
    { href: '/backend/marketing/quizzes', labelKey: 'marketing_automation.v08.quiz.nav', fallback: 'Quizzes', match: ['/backend/marketing/quizzes'] },
    { href: '/backend/marketing/signup-form', labelKey: 'marketing_automation.nav.tab.signup', fallback: 'Signup form' },
    { href: '/backend/marketing/inbound-hooks', labelKey: 'marketing_automation.nav.tab.inbound', fallback: 'Inbound hooks and requests', match: ['/backend/marketing/inbound-requests'] },
    { href: '/backend/marketing/loyalty', labelKey: 'marketing_automation.v08.loyalty.nav', fallback: 'Loyalty and referrals', match: ['/backend/marketing/loyalty', '/backend/marketing/referrals'] },
    { href: '/backend/marketing/demand', labelKey: 'marketing_automation.nav.tab.watches', fallback: 'Price watches' },
    { href: '/backend/marketing/lead-routing', labelKey: 'marketing_automation.nav.tab.routing', fallback: 'Lead routing' },
];
export const CONTENT_TABS: SubNavItem[] = [
    { href: '/backend/marketing/content-blocks', labelKey: 'marketing_automation.nav.tab.contentBlocks', fallback: 'Content blocks' },
    { href: '/backend/marketing/email-templates', labelKey: 'marketing_automation.nav.tab.emailTemplates', fallback: 'Email templates', match: ['/backend/marketing/email-templates'] },
    { href: '/backend/marketing/portal-messages', labelKey: 'marketing_automation.portalMessages.nav', fallback: 'In-app and push', match: ['/backend/marketing/portal-messages'] },
    { href: '/backend/marketing/brand-kit', labelKey: 'marketing_automation.nav.tab.brandKit', fallback: 'Brand kit' },
];
export const SETTINGS_TABS: SubNavItem[] = [
    { href: '/backend/marketing/settings', labelKey: 'marketing_automation.nav.tab.general', fallback: 'General' },
    { href: '/backend/marketing/deliverability', labelKey: 'marketing_automation.nav.tab.deliverability', fallback: 'Deliverability' },
    { href: '/backend/marketing/channels', labelKey: 'marketing_automation.v10.channels.nav', fallback: 'Channels and integrations' },
    { href: '/backend/marketing/analytics-integrations', labelKey: 'marketing_automation.v10.analytics.nav', fallback: 'Analytics and UTM' },
    { href: '/backend/marketing/extensions', labelKey: 'marketing_automation.developers.nav', fallback: 'Extensions and API (SDK v1.0)', match: ['/backend/marketing/developers', '/backend/marketing/extensions'] },
    { href: '/backend/marketing/brands', labelKey: 'marketing_automation.nav.tab.brands', fallback: 'Brands and stores' },
    { href: '/backend/marketing/privacy-compliance', labelKey: 'marketing_automation.v09.privacy.nav', fallback: 'Privacy and compliance' },
    { href: '/backend/marketing/jobs', labelKey: 'marketing_automation.nav.tab.diagnostics', fallback: 'Diagnostics' },
    { href: '/backend/marketing/operations', labelKey: 'marketing_automation.sla.operationsNav', fallback: 'Operations, DLQ and SLA', match: ['/backend/marketing/operations', '/backend/marketing/sla'] },
];
export function campaignTabs(campaignId: string): SubNavItem[] {
    const base = `/backend/marketing/campaigns/${campaignId}`;
    return [
        { href: base, labelKey: 'marketing_automation.nav.tab.path', fallback: 'Journey' },
        { href: `${base}/results`, labelKey: 'marketing_automation.nav.tab.results', fallback: 'Results' },
        { href: `${base}/runs`, labelKey: 'marketing_automation.nav.tab.runs', fallback: 'Runs' },
    ];
}
