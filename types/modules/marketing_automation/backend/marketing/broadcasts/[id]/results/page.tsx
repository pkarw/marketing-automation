'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { KpiCard } from "@open-mercato/ui/backend/charts";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { Button } from "@open-mercato/ui/primitives/button";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../../../components/useMarketingMutation.js";
import { canApplyBroadcastWinner, winningBroadcastVariant } from "../../../../../lib/broadcast/apply-winner.js";
import { BanditPanel } from "../../../../../components/BanditPanel.js";
type Tracking = {
    sends?: {
        sent: number;
    };
    events?: {
        opened: number;
        clicked: number;
        delivered: number;
    };
    uniqueRecipients?: {
        opened: number;
        clicked: number;
    };
    stoppedEarly?: number;
    broadcastVariants?: Array<{
        variantId: string;
        reached: number;
        opened: number;
        clicked: number;
        revenueNetPaid?: number;
        ordersCount?: number;
        rpr?: number;
        liftPercent?: number;
    }>;
};
type Campaign = {
    name?: string;
    broadcastConfig?: {
        abTest?: {
            enabled?: boolean;
            metric?: string;
            winnerVariantId?: string | null;
            variants?: Array<{
                id: string;
                label: string;
                subject: string;
            }>;
        } | null;
    } | null;
};
export default function BroadcastResultsPage({ params }: {
    params?: {
        id?: string;
    };
}) {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const runMutation = useMarketingMutation('apply-winner', typeof params?.id === 'string' ? params.id : '');
    const id = typeof params?.id === 'string' ? params.id : '';
    const [tracking, setTracking] = React.useState<Tracking | null>(null);
    const [campaign, setCampaign] = React.useState<Campaign | null>(null);
    React.useEffect(() => {
        if (!id)
            return;
        void Promise.all([
            apiCall<Tracking>(`/api/marketing_automation/campaigns/${id}/tracking`),
            apiCall<Campaign>(`/api/marketing_automation/campaigns/${id}`),
        ]).then(([metrics, record]) => {
            if (metrics.ok)
                setTracking(metrics.result ?? null);
            if (record.ok)
                setCampaign(record.result ?? null);
        });
    }, [id]);
    if (!tracking || !campaign)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    const sent = tracking.sends?.sent ?? 0;
    const opened = tracking.uniqueRecipients?.opened ?? 0;
    const clicked = tracking.uniqueRecipients?.clicked ?? 0;
    const ab = campaign.broadcastConfig?.abTest;
    return (<Page>
      <PageBody>
        <h1 className="mb-3 text-lg font-medium text-foreground">{campaign.name}</h1>
        <div className="grid gap-3 md:grid-cols-4">
          <KpiCard title={t('marketing_automation.results.kpi.sent', 'Sent')} value={sent}/>
          <KpiCard title={t('marketing_automation.broadcast.column.openRate', 'Open rate')} value={sent > 0 ? (opened / sent) * 100 : 0} formatValue={(value) => `${value.toFixed(1)}%`}/>
          <KpiCard title={t('marketing_automation.broadcast.column.ctr', 'CTR')} value={sent > 0 ? (clicked / sent) * 100 : 0} formatValue={(value) => `${value.toFixed(1)}%`}/>
          {(tracking.stoppedEarly ?? 0) > 0 ? (<KpiCard title={t('marketing_automation.results.stoppedEarly', 'Stopped early')} value={tracking.stoppedEarly ?? 0}/>) : null}
        </div>
        {ab?.enabled ? (<div className="mt-4 space-y-2">
            <div className="text-sm font-medium text-foreground">{t('marketing_automation.broadcast.abCompare', 'A/B variants')}</div>
            {(ab.variants ?? []).map((variant) => {
                const stats = tracking.broadcastVariants?.find((entry) => entry.variantId === variant.id);
                const reached = stats?.reached ?? 0;
                const openRate = reached > 0 ? ((stats?.opened ?? 0) / reached) * 100 : 0;
                const ctr = reached > 0 ? ((stats?.clicked ?? 0) / reached) * 100 : 0;
                return (<div key={variant.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3 text-sm">
                  <span className="font-medium text-foreground">{variant.label}</span>
                  <span className="text-muted-foreground">{variant.subject}</span>
                  <span>{t('marketing_automation.broadcast.column.openRate', 'Open rate')} {openRate.toFixed(1)}%</span>
                  <span>{t('marketing_automation.broadcast.column.ctr', 'CTR')} {ctr.toFixed(1)}%</span>
                  <span>{t('marketing_automation.revenue.column.revenue', 'True Net Paid')} {(stats?.revenueNetPaid ?? 0).toFixed(2)}</span>
                  <span>RPR {(stats?.rpr ?? 0).toFixed(2)}</span>
                  {(tracking.broadcastVariants ?? []).reduce((sum, row) => sum + (row.ordersCount ?? 0), 0) < 10 ? <StatusBadge variant="warning">{t('marketing_automation.revenue.lowSample', 'Sample too small')}</StatusBadge> : null}
                  {ab.winnerVariantId === variant.id ? <StatusBadge variant="success">{t('marketing_automation.broadcast.winner', 'Winner')}</StatusBadge> : null}
                </div>);
            })}
            {(() => {
                const winner = winningBroadcastVariant(tracking.broadcastVariants ?? []);
                const sampleTooSmall = !winner || !canApplyBroadcastWinner(winner.ordersCount ?? 0);
                return (<div className="space-y-2">
                  {sampleTooSmall ? (<p className="text-sm text-muted-foreground">{t('marketing_automation.revenue.sampleTooSmallExplain', 'Apply winner stays disabled until the leading variant has at least 10 attributed orders.')}</p>) : null}
                  <Button size="sm" disabled={sampleTooSmall} onClick={async () => {
                        if (!winner || sampleTooSmall)
                            return;
                        const ok = await confirm({ text: t('marketing_automation.revenue.applyWinner', 'Apply the winning variant to the remaining recipients?') });
                        if (!ok)
                            return;
                        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/campaigns/${id}/apply-split-winner`, {
                            method: 'POST',
                            headers: { 'content-type': 'application/json' },
                            body: JSON.stringify({ variantKey: winner.variantId }),
                        }));
                    }}>{t('marketing_automation.revenue.applyWinnerCta', 'Apply winner')}</Button>
                </div>);
            })()}
          </div>) : null}
        <div className="mt-6">
          <BanditPanel campaignId={id}/>
        </div>
        {ConfirmDialogElement}
      </PageBody>
    </Page>);
}
