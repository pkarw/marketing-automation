'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Button } from "@open-mercato/ui/primitives/button";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Dashboard = {
    bounceRate: number;
    complaintRate: number;
    complaintLevel: 'ok' | 'warning' | 'critical';
    activeSuppressions: number;
    delivered30d: number;
    suppressions: Array<{
        id: string;
        email: string;
        reason: string;
        source: string;
        createdAt: string;
    }>;
    events: Array<{
        id: string;
        provider: string;
        kind: string;
        createdAt: string;
    }>;
    webhooks: {
        resend: string;
        postmark: string;
        ses: string;
    };
};
export default function DeliverabilityPage() {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const runMutation = useMarketingMutation('deliverability');
    const [data, setData] = React.useState<Dashboard | null>(null);
    const [failed, setFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        const result = await apiCall<Dashboard>('/api/marketing_automation/deliverability');
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    if (failed)
        return <Page><PageBody><Alert status="error"><AlertDescription>{t('marketing_automation.deliverability.loadFailed', 'Could not load deliverability.')}</AlertDescription></Alert></PageBody></Page>;
    if (!data)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <h1 className="mb-3 text-lg font-semibold">{t('marketing_automation.deliverability.title', 'Deliverability')}</h1>
        <div className="mb-6 grid gap-3 md:grid-cols-4">
          <Kpi label={t('marketing_automation.deliverability.bounceRate', 'Bounce rate')} value={pct(data.bounceRate)}/>
          <Kpi label={t('marketing_automation.deliverability.complaintRate', 'Spam complaint rate')} value={pct(data.complaintRate)} badge={data.complaintLevel}/>
          <Kpi label={t('marketing_automation.deliverability.suppressions', 'Active suppressions')} value={String(data.activeSuppressions)}/>
          <Kpi label={t('marketing_automation.deliverability.delivered', 'Delivered 30d')} value={String(data.delivered30d)}/>
        </div>
        {data.complaintLevel !== 'ok' ? (<Alert status={data.complaintLevel === 'critical' ? 'error' : 'warning'}>
            <AlertDescription>{t('marketing_automation.deliverability.complaintWarn', 'Gmail and Yahoo warn at 0.1% and treat 0.3% as critical.')}</AlertDescription>
          </Alert>) : null}
        <h2 className="mt-6 text-base font-semibold">{t('marketing_automation.deliverability.suppressionList', 'Suppressions')}</h2>
        {data.suppressions.length === 0 ? <EmptyState title={t('marketing_automation.deliverability.noSuppressions', 'No suppressions.')}/> : (<table className="mt-2 w-full text-sm">
            <thead><tr><th className="text-left">{t('marketing_automation.forms.field.email', 'Email')}</th><th>{t('marketing_automation.deliverability.reason', 'Reason')}</th><th>{t('marketing_automation.deliverability.source', 'Source')}</th><th>{t('marketing_automation.deliverability.date', 'Date')}</th><th /></tr></thead>
            <tbody>
              {data.suppressions.map((row) => (<tr key={row.id}>
                  <td>{row.email}</td><td>{row.reason}</td><td>{row.source}</td><td>{new Date(row.createdAt).toLocaleString()}</td>
                  <td><Button size="sm" variant="outline" onClick={() => {
                    void confirm({ text: t('marketing_automation.deliverability.liftConfirm', 'Lift this suppression?') }).then((ok) => {
                        if (!ok)
                            return;
                        void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability?id=${row.id}`, { method: 'DELETE' })).then(() => load());
                    });
                }}>{t('marketing_automation.deliverability.lift', 'Lift suppression')}</Button></td>
                </tr>))}
            </tbody>
          </table>)}
        <h2 className="mt-6 text-base font-semibold">{t('marketing_automation.deliverability.events', 'Recent ESP events')}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {data.events.map((event) => <li key={event.id}>{event.provider} · {event.kind} · {new Date(event.createdAt).toLocaleString()}</li>)}
        </ul>
        <h2 className="mt-6 text-base font-semibold">{t('marketing_automation.deliverability.webhooks', 'Webhook endpoints')}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {Object.entries(data.webhooks).map(([provider, path]) => (<li key={provider} className="flex items-center gap-2">
              <span>{provider}: {path}</span>
              <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(path); }}>{t('marketing_automation.deliverability.copy', 'Copy')}</Button>
            </li>))}
        </ul>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <Alert status="information"><AlertDescription>{t('marketing_automation.deliverability.recBounce', 'Keep hard bounces under 2% by confirming new signups.')}</AlertDescription></Alert>
          <Alert status="information"><AlertDescription>{t('marketing_automation.deliverability.recComplaint', 'Honor complaints immediately and never re-mail suppressed addresses.')}</AlertDescription></Alert>
        </div>
        {ConfirmDialogElement}
      </PageBody>
    </Page>);
}
function Kpi({ label, value, badge }: {
    label: string;
    value: string;
    badge?: string;
}) {
    return (<div className="rounded-lg border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
      {badge && badge !== 'ok' ? <StatusBadge variant={badge === 'critical' ? 'error' : 'warning'}>{badge}</StatusBadge> : null}
    </div>);
}
