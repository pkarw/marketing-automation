'use client';
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { ErrorMessage } from "@open-mercato/ui/backend/detail/ErrorMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../components/MarketingNav.js";
type CampaignListItem = {
    id: string;
    name: string;
    description: string | null;
    isEnabled: boolean;
    triggerCount: number;
    stepCount: number;
    totalRuns: number;
    waitingRuns: number;
    updatedAt: string;
};
type OverviewStats = {
    totalCampaigns: number;
    activeCampaigns: number;
    totalRuns: number;
    waitingRuns: number;
    messagesSent: number;
    unsubscribedContacts: number;
};
const STARTER_TEMPLATES = [
    {
        id: 'welcome',
        name: 'Welcome Onboarding Journey',
        description: 'Greets newly created contacts, waits 2 days, then awards onboarding points.',
        triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
        definition: {
            audience: null,
            reentryPolicy: 'once',
            sendPolicy: { quietHoursStart: 22, quietHoursEnd: 8, timeZone: 'UTC', maxMessagesPerDay: 2, maxMessagesPerWeek: 5 },
            steps: [
                {
                    id: 'step-welcome-email',
                    type: 'send_email',
                    label: 'Send welcome email',
                    params: {
                        subject: 'Welcome, {{customer.displayName}}!',
                        html: '<h2>Welcome aboard!</h2><p>Thanks for joining us. Explore our latest offers <a href="https://example.com/welcome">here</a>.</p>',
                        trackOpens: true,
                        trackClicks: true,
                    },
                },
                { id: 'step-wait-2d', type: 'wait', label: 'Wait 2 days', params: { durationMinutes: 2880 } },
                { id: 'step-welcome-points', type: 'add_points', label: 'Award 25 welcome points', params: { points: 25, reason: 'Completed welcome journey' } },
            ],
        },
    },
    {
        id: 'ab-promo',
        name: 'A/B Promotional Split',
        description: 'Splits eligible buyers 50/50 between two offers and tracks click & revenue winners.',
        triggers: [{ kind: 'event', eventId: 'sales.order.completed' }],
        definition: {
            audience: { field: 'orders.count', operator: 'gte', value: 1 },
            reentryPolicy: 'cooldown',
            reentryCooldownDays: 30,
            sendPolicy: { quietHoursStart: 21, quietHoursEnd: 9, timeZone: 'UTC', maxMessagesPerWeek: 3 },
            steps: [
                {
                    id: 'step-ab-split',
                    type: 'split',
                    label: '50/50 Offer Test',
                    params: {
                        variants: [
                            {
                                key: 'variant_a',
                                label: 'Free Shipping',
                                weight: 50,
                                steps: [
                                    {
                                        id: 'step-a-email',
                                        type: 'send_email',
                                        label: 'Send Free Shipping offer',
                                        params: {
                                            subject: 'Free shipping on your next order',
                                            html: '<p>Enjoy free shipping this week: <a href="https://example.com/free-shipping">Shop now</a>.</p>',
                                        },
                                    },
                                ],
                            },
                            {
                                key: 'variant_b',
                                label: 'Bonus Loyalty Points',
                                weight: 50,
                                steps: [
                                    {
                                        id: 'step-b-email',
                                        type: 'send_email',
                                        label: 'Send Bonus Points offer',
                                        params: {
                                            subject: 'Earn double loyalty points',
                                            html: '<p>Double points on every order this week: <a href="https://example.com/double-points">Explore</a>.</p>',
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                },
                { id: 'step-nps', type: 'nps_survey', label: 'Ask NPS follow-up', params: { subject: 'How was your experience?', question: 'How likely are you to recommend us to a friend?' } },
            ],
        },
    },
    {
        id: 'winback',
        name: '90-Day Dormant Win-Back',
        description: 'Daily scheduled sweep for buyers who have not ordered in 90+ days.',
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'customers' }],
        definition: {
            audience: {
                combinator: 'AND',
                rules: [
                    { field: 'orders.count', operator: 'gte', value: 1 },
                    { field: 'orders.daysSinceLast', operator: 'gte', value: 90 },
                ],
            },
            reentryPolicy: 'cooldown',
            reentryCooldownDays: 90,
            steps: [
                {
                    id: 'step-winback-email',
                    type: 'send_email',
                    label: 'Send win-back message',
                    params: {
                        subject: 'We miss you, {{customer.displayName}}',
                        html: '<p>Come back and see what is new: <a href="https://example.com/new">Browse catalog</a>.</p>',
                    },
                },
            ],
        },
    },
];
export default function MarketingCampaignsPage() {
    const t = useT();
    const router = useRouter();
    const [items, setItems] = React.useState<CampaignListItem[]>([]);
    const [overview, setOverview] = React.useState<OverviewStats | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [search, setSearch] = React.useState('');
    const [statusFilter, setStatusFilter] = React.useState<'all' | 'enabled' | 'disabled'>('all');
    const [creating, setCreating] = React.useState(false);
    const [newName, setNewName] = React.useState('');
    const [newDescription, setNewDescription] = React.useState('');
    const [showCreate, setShowCreate] = React.useState(false);
    const loadCampaigns = React.useCallback(async () => {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        if (search.trim())
            params.set('search', search.trim());
        if (statusFilter !== 'all')
            params.set('status', statusFilter);
        const res = await apiCall<{
            items: CampaignListItem[];
            overview: OverviewStats;
        }>(`/api/marketing_automation/campaigns?${params.toString()}`);
        if (!res.ok || !res.result) {
            setError(t('marketing_automation.errors.loadListFailed', 'Failed to load marketing campaigns'));
            setLoading(false);
            return;
        }
        setItems(res.result.items);
        setOverview(res.result.overview);
        setLoading(false);
    }, [search, statusFilter, t]);
    React.useEffect(() => {
        void loadCampaigns();
    }, [loadCampaigns]);
    async function handleCreate(payload: {
        name: string;
        description?: string;
        triggers?: unknown[];
        definition?: unknown;
    }) {
        if (!payload.name.trim())
            return;
        setCreating(true);
        const res = await apiCall<{
            id: string;
        }>('/api/marketing_automation/campaigns', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        setCreating(false);
        if (!res.ok || !res.result?.id) {
            flash(t('marketing_automation.errors.saveFailed', 'Could not create campaign'), 'error');
            return;
        }
        flash(t('marketing_automation.campaign.saved', 'Campaign created'), 'success');
        router.push(`/backend/marketing/campaigns/${res.result.id}`);
    }
    async function handleToggle(campaign: CampaignListItem) {
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaign.id}/enabled`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isEnabled: !campaign.isEnabled }),
        });
        if (!res.ok) {
            flash(t('marketing_automation.errors.saveFailed', 'Could not update campaign status'), 'error');
            return;
        }
        flash(!campaign.isEnabled
            ? t('marketing_automation.status.enabled', 'Campaign enabled')
            : t('marketing_automation.status.disabled', 'Campaign disabled'), 'success');
        void loadCampaigns();
    }
    async function handleDelete(campaign: CampaignListItem) {
        const res = await apiCall(`/api/marketing_automation/campaigns/${campaign.id}`, {
            method: 'DELETE',
        });
        if (!res.ok) {
            flash(t('marketing_automation.errors.deleteFailed', 'Could not delete campaign'), 'error');
            return;
        }
        flash(t('marketing_automation.action.delete', 'Campaign deleted'), 'success');
        void loadCampaigns();
    }
    return (<Page>
      <PageBody>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {t('marketing_automation.nav.group', 'Marketing Automation')}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {t('marketing_automation.dashboard.overview.subtitle', 'Author visual journeys, govern customer consent, and measure campaign outcomes.')}
            </p>
          </div>
          <Button onClick={() => setShowCreate((prev) => !prev)}>
            {t('marketing_automation.action.create', 'New campaign')}
          </Button>
        </div>

        <MarketingSubNav />

        {overview ? (<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 mb-6">
            {[
                { label: t('marketing_automation.kpi.campaigns', 'Campaigns'), value: overview.totalCampaigns },
                { label: t('marketing_automation.kpi.active', 'Active'), value: overview.activeCampaigns },
                { label: t('marketing_automation.kpi.runs', 'Total runs'), value: overview.totalRuns },
                { label: t('marketing_automation.kpi.waiting', 'Waiting'), value: overview.waitingRuns },
                { label: t('marketing_automation.kpi.sent', 'Messages sent'), value: overview.messagesSent },
                { label: t('marketing_automation.kpi.unsubscribed', 'Unsubscribed'), value: overview.unsubscribedContacts },
            ].map((stat) => (<div key={stat.label} className="rounded-lg border border-border bg-card p-4">
                <div className="text-xs font-medium text-muted-foreground">{stat.label}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</div>
              </div>))}
          </div>) : null}

        {showCreate ? (<div className="rounded-lg border border-border bg-card p-5 mb-6 space-y-4">
            <h2 className="text-base font-semibold">
              {t('marketing_automation.action.create', 'Create new campaign')}
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('marketing_automation.list.columns.name', 'Campaign name')}/>
              <Input value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder={t('marketing_automation.form.description', 'Short description (optional)')}/>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={creating || !newName.trim()} onClick={() => handleCreate({ name: newName.trim(), description: newDescription.trim() || undefined })}>
                {t('marketing_automation.action.create', 'Create blank campaign')}
              </Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
            </div>
            <div className="border-t border-border pt-4">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
                {t('marketing_automation.action.fromTemplate', 'Or start from a blueprint')}
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {STARTER_TEMPLATES.map((tpl) => (<div key={tpl.id} className="rounded-md border border-border p-3 flex flex-col justify-between gap-2">
                    <div>
                      <div className="font-medium text-sm">{tpl.name}</div>
                      <p className="text-xs text-muted-foreground mt-1">{tpl.description}</p>
                    </div>
                    <Button size="sm" variant="outline" disabled={creating} onClick={() => handleCreate({
                    name: tpl.name,
                    description: tpl.description,
                    triggers: tpl.triggers,
                    definition: tpl.definition,
                })}>
                      {t('marketing_automation.action.fromTemplate', 'Use blueprint')}
                    </Button>
                  </div>))}
              </div>
            </div>
          </div>) : null}

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('common.search', 'Search campaigns...')} className="max-w-xs"/>
          {(['all', 'enabled', 'disabled'] as const).map((status) => (<Button key={status} size="sm" variant={statusFilter === status ? 'default' : 'outline'} onClick={() => setStatusFilter(status)}>
              {status === 'all'
                ? t('common.all', 'All')
                : status === 'enabled'
                    ? t('marketing_automation.status.enabled', 'Enabled')
                    : t('marketing_automation.status.disabled', 'Draft / Disabled')}
            </Button>))}
        </div>

        {loading ? (<LoadingMessage label={t('common.loading', 'Loading campaigns...')}/>) : error ? (<ErrorMessage label={error}/>) : items.length === 0 ? (<EmptyState title={t('marketing_automation.list.emptyTitle', 'No marketing campaigns yet')} description={t('marketing_automation.list.emptyBody', 'Create a blank campaign or pick a starter blueprint to author your first visual journey.')} action={<Button onClick={() => setShowCreate(true)}>
                {t('marketing_automation.action.create', 'New campaign')}
              </Button>}/>) : (<div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">{t('marketing_automation.list.columns.name', 'Campaign')}</th>
                  <th className="px-4 py-3">{t('marketing_automation.list.columns.status', 'Status')}</th>
                  <th className="px-4 py-3">{t('marketing_automation.list.columns.triggers', 'Triggers')}</th>
                  <th className="px-4 py-3">{t('marketing_automation.list.columns.steps', 'Steps')}</th>
                  <th className="px-4 py-3">{t('marketing_automation.list.columns.runs', 'Runs')}</th>
                  <th className="px-4 py-3 text-right">{t('common.actions', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((campaign) => (<tr key={campaign.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <Link href={`/backend/marketing/campaigns/${campaign.id}`} className="font-medium text-foreground hover:underline">
                        {campaign.name}
                      </Link>
                      {campaign.description ? (<div className="text-xs text-muted-foreground line-clamp-1">{campaign.description}</div>) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={campaign.isEnabled ? 'default' : 'secondary'}>
                        {campaign.isEnabled
                    ? t('marketing_automation.status.enabled', 'Enabled')
                    : t('marketing_automation.status.disabled', 'Draft')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{campaign.triggerCount}</td>
                    <td className="px-4 py-3 tabular-nums">{campaign.stepCount}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {campaign.totalRuns}
                      {campaign.waitingRuns > 0 ? (<span className="ml-1 text-xs text-muted-foreground">({campaign.waitingRuns} waiting)</span>) : null}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/backend/marketing/campaigns/${campaign.id}`}>
                          {t('marketing_automation.action.edit', 'Edit journey')}
                        </Link>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleToggle(campaign)}>
                        {campaign.isEnabled
                    ? t('marketing_automation.action.disable', 'Disable')
                    : t('marketing_automation.action.enable', 'Enable')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(campaign)}>
                        {t('marketing_automation.action.delete', 'Delete')}
                      </Button>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </PageBody>
    </Page>);
}
