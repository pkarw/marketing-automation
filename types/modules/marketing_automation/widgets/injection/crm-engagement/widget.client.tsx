'use client';
import * as React from "react";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { Button } from "@open-mercato/ui/primitives/button";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import type { InjectionWidgetComponentProps } from "@open-mercato/shared/modules/widgets/injection";
type RecordContext = {
    resourceKind?: string | null;
    resourceId?: string | null;
};
type Engagement = {
    entityType: string;
    entityId: string;
    openDeal: boolean;
    journeys: Array<{
        id: string;
        campaignName: string | null;
        status: string;
        subjectEntityId: string | null;
    }>;
    messages: Array<{
        id: string;
        channel: string;
        status: string;
        suppressionReason: string | null;
        sentAt: string;
    }>;
    consent: Array<{
        channel: string;
        state: string;
        subjectEntityId: string;
    }>;
};
function targetOf(context: RecordContext | null | undefined): {
    entityType: string;
    entityId: string;
} | null {
    const kind = typeof context?.resourceKind === 'string' ? context.resourceKind : '';
    const entityId = typeof context?.resourceId === 'string' ? context.resourceId : '';
    const entityType = kind.replace('customers.', '');
    if (!entityId || !['person', 'company', 'deal'].includes(entityType))
        return null;
    return { entityType, entityId };
}
export default function CrmEngagementWidget({ context, }: InjectionWidgetComponentProps<RecordContext, Record<string, unknown>>) {
    const t = useT();
    const target = targetOf(context);
    const [data, setData] = React.useState<Engagement | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        if (!target) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setFailed(false);
        const result = await apiCall<Engagement>(`/api/marketing_automation/crm/engagement?entityType=${target.entityType}&entityId=${target.entityId}`);
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
        setLoading(false);
    }, [target?.entityType, target?.entityId]);
    React.useEffect(() => { void load(); }, [load]);
    if (!target) {
        return <EmptyState title={t('marketing_automation.crmWidget.noPerson', 'Link a person to see marketing activity.')}/>;
    }
    if (loading)
        return <Spinner />;
    if (failed || !data) {
        return (<div className="space-y-2">
        <p className="text-sm text-muted-foreground">{t('marketing_automation.crmWidget.loadFailed', 'Could not load marketing activity.')}</p>
        <Button variant="outline" size="sm" onClick={() => { void load(); }}>{t('marketing_automation.runs.retry', 'Try again')}</Button>
      </div>);
    }
    if (data.journeys.length === 0 && data.messages.length === 0) {
        return <EmptyState title={t('marketing_automation.crmWidget.empty', 'This contact has not been in a campaign yet.')}/>;
    }
    return (<div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {data.openDeal ? (<StatusBadge variant="warning">{t('marketing_automation.crmWidget.openDeal', 'Open deal')}</StatusBadge>) : null}
        {data.consent.map((row) => (<StatusBadge key={`${row.subjectEntityId}-${row.channel}`} variant={row.state === 'subscribed' ? 'success' : 'neutral'}>
            {row.channel}: {row.state}
          </StatusBadge>))}
      </div>
      <ul className="space-y-2 text-sm">
        {data.journeys.map((run) => (<li key={run.id}>
            {run.campaignName ?? run.id} — {run.status}
          </li>))}
      </ul>
      <ul className="space-y-1 text-sm text-muted-foreground">
        {data.messages.map((message) => (<li key={message.id}>
            {message.channel} · {message.status}{message.suppressionReason ? ` · ${message.suppressionReason}` : ''} · {message.sentAt}
          </li>))}
      </ul>
    </div>);
}
