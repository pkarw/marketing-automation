"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Signal = {
    id: string;
    kind: string;
    priority: string;
    title: string;
    status: string;
    estimatedImpact: string | null;
    evidence: Record<string, unknown>;
    plan?: {
        reviewUrl?: string;
        diagnosis?: string;
    } | null;
};
type Inbox = {
    collecting: boolean;
    baselineDays: number;
    requiredDays: number;
    currency?: string;
    signals: Signal[];
};
function formatImpact(value: string | null, currency: string | undefined): string | null {
    if (!value)
        return null;
    const amount = Number(value);
    if (!Number.isFinite(amount))
        return value;
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'PLN' }).format(amount);
    }
    catch {
        return `${currency || 'PLN'} ${amount.toFixed(2)}`;
    }
}
function rationale(signal: Signal): string {
    const evidence = signal.evidence ?? {};
    if (typeof evidence.dropPercent === 'number')
        return `${Math.round(Math.abs(evidence.dropPercent) * 100)}%`;
    if (typeof evidence.moved === 'number')
        return String(evidence.moved);
    if (typeof evidence.bounceRate === 'number')
        return `${Math.round(evidence.bounceRate * 1000) / 10}%`;
    if (typeof evidence.onHand === 'number')
        return String(evidence.onHand);
    return signal.title;
}
export default function GrowthBriefingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('growth');
    const [data, setData] = React.useState<Inbox | null>(null);
    const load = React.useCallback(async () => {
        const result = await apiCall<Inbox>('/api/marketing_automation/growth/signals');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const act = async (id: string, action: 'snooze' | 'dismiss' | 'create_drafts') => {
        await runMutation(() => apiCall(`/api/marketing_automation/growth/signals/${id}/action`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action }),
        }));
        await load();
    };
    if (!data)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    const visible = data.signals.filter((row) => row.status === 'open' || row.status === 'drafted');
    const kindLabel = (kind: string) => t(`marketing_automation.v08.growth.kind.${kind}`, kind);
    const priorityLabel = (priority: string) => t(`marketing_automation.v08.growth.priority.${priority}`, priority);
    return (<Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load(); }}/>
        <MarketingSubNav items={OVERVIEW_TABS}/>
        <div className="mb-4 flex gap-2">
          <Button onClick={() => { void runMutation(() => apiCall('/api/marketing_automation/growth/scan', { method: 'POST' })).then(() => load()); }}>
            {t('marketing_automation.v08.growth.scan', 'Scan now')}
          </Button>
        </div>
        {data.collecting ? (<div className="mb-4 space-y-2 rounded-lg border p-4">
            <EmptyState title={t('marketing_automation.v08.growth.collecting', 'Collecting a 14-day baseline before anomalies can fire.')}/>
            <p className="text-sm text-muted-foreground">
              {t('marketing_automation.v08.growth.collectingProgress', 'Baseline day')} {data.baselineDays} / {data.requiredDays}
            </p>
            <Progress value={Math.min(100, Math.round((data.baselineDays / Math.max(1, data.requiredDays)) * 100))}/>
          </div>) : null}
        {visible.length === 0 ? (data.collecting ? null : (<EmptyState title={t('marketing_automation.v08.growth.healthy', 'Revenue, deliverability and stock are within the normal range.')}/>)) : (<div className="space-y-3">
            {visible.map((signal) => {
                const impact = formatImpact(signal.estimatedImpact, data.currency);
                const reviewUrl = signal.plan?.reviewUrl;
                return (<div key={signal.id} className="rounded-lg border p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusBadge variant={signal.priority === 'critical' ? 'error' : 'warning'}>{priorityLabel(signal.priority)}</StatusBadge>
                    <StatusBadge variant="neutral">{kindLabel(signal.kind)}</StatusBadge>
                  </div>
                  <div className="font-medium">{t(`marketing_automation.v08.growth.title.${signal.kind}`, signal.title)}</div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t('marketing_automation.v08.growth.rationale', 'Evidence')}: {rationale(signal)}
                  </p>
                  {impact ? <p className="text-sm text-muted-foreground">{t('marketing_automation.v08.growth.impact', 'Estimated impact')}: {impact}</p> : null}
                  <p className="mt-2 text-xs text-muted-foreground">{t('marketing_automation.v08.growth.hitlNotice', 'Plans create drafts only. A person must publish or send.')}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {signal.status === 'open' ? (<Button onClick={() => { void act(signal.id, 'create_drafts'); }}>{t('marketing_automation.v08.growth.createDrafts', 'Save as draft')}</Button>) : null}
                    {reviewUrl ? (<Button variant="outline" asChild>
                        <Link href={reviewUrl}>{t('marketing_automation.v08.growth.reviewDraft', 'Review draft')}</Link>
                      </Button>) : null}
                    {signal.status === 'open' ? (<>
                        <Button variant="outline" onClick={() => { void act(signal.id, 'snooze'); }}>{t('marketing_automation.v08.growth.snooze', 'Snooze 14 days')}</Button>
                        <Button variant="outline" onClick={() => { void act(signal.id, 'dismiss'); }}>{t('marketing_automation.v08.growth.dismiss', 'Dismiss')}</Button>
                      </>) : null}
                  </div>
                </div>);
            })}
          </div>)}
      </PageBody>
    </Page>);
}
