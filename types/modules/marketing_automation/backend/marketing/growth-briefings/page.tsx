"use client";
import * as React from "react";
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
};
type Inbox = {
    collecting: boolean;
    baselineDays: number;
    requiredDays: number;
    signals: Signal[];
};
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
    return (<Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load(); }}/>
        <MarketingSubNav items={OVERVIEW_TABS}/>
        <div className="mb-4 flex gap-2">
          <Button onClick={() => { void runMutation(() => apiCall('/api/marketing_automation/growth/scan', { method: 'POST' })).then(() => load()); }}>
            {t('marketing_automation.v08.growth.scan', 'Scan now')}
          </Button>
        </div>
        {data.collecting ? (<div className="space-y-2">
            <EmptyState title={t('marketing_automation.v08.growth.collecting', 'Collecting a 14-day baseline before anomalies can fire.')}/>
            <Progress value={Math.min(100, Math.round((data.baselineDays / data.requiredDays) * 100))}/>
          </div>) : data.signals.filter((row) => row.status === 'open').length === 0 ? (<EmptyState title={t('marketing_automation.v08.growth.healthy', 'Revenue, deliverability and stock are within the normal range.')}/>) : (<div className="space-y-3">
            {data.signals.filter((row) => row.status === 'open').map((signal) => (<div key={signal.id} className="rounded-lg border p-4">
                <div className="mb-2 flex items-center gap-2">
                  <StatusBadge variant={signal.priority === 'critical' ? 'error' : 'warning'}>{signal.priority}</StatusBadge>
                  <StatusBadge variant="neutral">{signal.kind}</StatusBadge>
                </div>
                <div className="font-medium">{signal.title}</div>
                {signal.estimatedImpact ? <p className="text-sm text-muted-foreground">{t('marketing_automation.v08.growth.impact', 'Estimated impact')}: {signal.estimatedImpact}</p> : null}
                <p className="mt-2 text-xs text-muted-foreground">{t('marketing_automation.v08.growth.hitlNotice', 'Plans create drafts only. A person must publish or send.')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => { void act(signal.id, 'create_drafts'); }}>{t('marketing_automation.v08.growth.createDrafts', 'Save as draft')}</Button>
                  <Button variant="outline" onClick={() => { void act(signal.id, 'snooze'); }}>{t('marketing_automation.v08.growth.snooze', 'Snooze 14 days')}</Button>
                  <Button variant="outline" onClick={() => { void act(signal.id, 'dismiss'); }}>{t('marketing_automation.v08.growth.dismiss', 'Dismiss')}</Button>
                </div>
              </div>))}
          </div>)}
      </PageBody>
    </Page>);
}
