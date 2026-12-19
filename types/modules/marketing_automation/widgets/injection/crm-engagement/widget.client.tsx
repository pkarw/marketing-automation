'use client';
import * as React from "react";
import Link from "next/link";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { Button } from "@open-mercato/ui/primitives/button";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import type { InjectionWidgetComponentProps } from "@open-mercato/shared/modules/widgets/injection";
import { ensureMarketingAiUiPartsRegistered } from "../../../lib/ai/register-ui-parts.client.js";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
type RecordContext = {
    resourceKind?: string | null;
    resourceId?: string | null;
};
type Engagement = {
    entityType: string;
    entityId: string;
    people: string[];
    openDeal: boolean;
    score?: number;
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
    buyingGroup?: {
        active: boolean;
        activeCount: number;
        members: Array<{
            personEntityId: string;
            role: string | null;
            score: number;
            lastActivity: string | null;
            displayName?: string | null;
            profileUrl?: string;
        }>;
    };
    salesReplyPauses?: Array<{
        runId: string;
        campaignName?: string | null;
        messageUrl: string | null;
        explain: string | null;
        pausedAt: string;
        resumeAt?: string | null;
        resumedAt?: string | null;
    }>;
    serviceGuard?: {
        active: boolean;
        label?: string;
        href?: string | null;
        kind?: string;
    } | null;
    holdout?: {
        active: boolean;
        name: string;
        endsAt: string | null;
        bucket: string | null;
    } | null;
    predictive?: {
        collecting?: boolean;
        currency?: string;
        contact?: {
            projectedLtv?: number | null;
            churnRisk?: string;
            why?: string[];
            nextOrderDays?: number | null;
        };
        sto?: {
            hour: number | null;
            confidence: string;
            explanation: string;
            filteredMppOpens: number;
        };
    } | null;
    brands?: {
        switcherVisible?: boolean;
        channels?: Array<{
            salesChannelId: string;
            name: string;
        }>;
    };
};
function roleLabel(t: (key: string, fallback: string) => string, role: string | null): string {
    if (!role)
        return t('marketing_automation.abm.anyRole', 'Any role');
    const key = `marketing_automation.abm.role.${role}`;
    const fallback = role.replace(/_/g, ' ');
    return t(key, fallback);
}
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
function consentVariant(state: string): 'success' | 'error' | 'warning' | 'neutral' {
    if (state === 'subscribed')
        return 'success';
    if (state === 'unsubscribed')
        return 'error';
    if (state === 'pending_confirmation' || state === 'pending')
        return 'warning';
    return 'neutral';
}
export default function CrmEngagementWidget({ context, }: InjectionWidgetComponentProps<RecordContext, Record<string, unknown>>) {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    React.useEffect(() => { ensureMarketingAiUiPartsRegistered(); }, []);
    const target = targetOf(context);
    const [data, setData] = React.useState<Engagement | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [loyalty, setLoyalty] = React.useState<{
        loyalty?: {
            account?: {
                availablePoints?: number;
                tierKey?: string;
            };
        };
        fatigue?: {
            used7d?: number;
            max7d?: number;
            email?: number;
            sms?: number;
            portal?: number;
        };
        zeroParty?: Array<{
            id: string;
        }>;
    } | null>(null);
    const [b2b, setB2b] = React.useState<{
        invoiceGuard?: {
            active: boolean;
            count: number;
            totalBaseAmount: number;
            invoices: Array<{
                invoiceNumber?: string;
                daysOverdue?: number;
                outstandingBaseAmount?: number;
            }>;
        };
        quotes?: Array<{
            quoteNumber?: string;
            validUntil?: string;
        }>;
        recurrences?: Array<{
            nextInvoiceOn?: string;
            frequency?: string;
        }>;
    } | null>(null);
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
    React.useEffect(() => {
        if (!target || target.entityType !== 'person')
            return;
        void apiCall<typeof loyalty>(`/api/marketing_automation/loyalty/customers/${target.entityId}`).then((result) => {
            if (result.ok && result.result)
                setLoyalty(result.result);
        });
    }, [target?.entityId, target?.entityType]);
    React.useEffect(() => {
        if (!target)
            return;
        void apiCall<typeof b2b>(`/api/marketing_automation/crm/b2b?entityId=${target.entityId}`).then((result) => {
            if (result.ok && result.result)
                setB2b(result.result);
        });
    }, [target?.entityId, target?.entityType]);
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
    const score = Math.max(0, Math.min(100, data.score ?? 0));
    const email = data.consent.find((row) => row.channel === 'email');
    const sms = data.consent.find((row) => row.channel === 'sms');
    return (<div className="space-y-4">
      {data.entityType === 'deal' && data.openDeal ? (<Alert status="warning"><AlertDescription>{t('marketing_automation.crmWidget.dealGuard', 'Smart Guard can pause promotional marketing for people on this deal.')}</AlertDescription></Alert>) : null}
      {loyalty?.loyalty?.account ? (<div className="rounded-lg border p-4 text-sm">
          <div className="font-medium">{t('marketing_automation.v08.loyalty.crmTitle', 'Loyalty and VIP tier')}</div>
          <p>{loyalty.loyalty.account.availablePoints ?? 0} · {loyalty.loyalty.account.tierKey}</p>
          {loyalty.fatigue ? (<p>{t('marketing_automation.v08.fatigue.crmUsageSummary', 'Communication budget')}: {loyalty.fatigue.used7d ?? 0}/{loyalty.fatigue.max7d ?? 0}</p>) : null}
          {(loyalty.zeroParty ?? []).length > 0 ? <p>{t('marketing_automation.v08.quiz.crmAnswers', 'Zero-party answers')}: {loyalty.zeroParty?.length}</p> : null}
        </div>) : null}
      {data.holdout?.active ? (<StatusBadge variant="warning">{t('marketing_automation.crmWidget.holdout', 'Holdout')}: {data.holdout.name}{data.holdout.endsAt ? ` (${data.holdout.endsAt.slice(0, 10)})` : ''}</StatusBadge>) : null}
      {data.predictive ? (<div className="rounded-lg border p-4 text-sm">
          <div className="font-medium">{t('marketing_automation.predictive.crmTitle', 'Prediction and send time')}</div>
          {data.predictive.collecting ? (<p>{t('marketing_automation.predictive.insufficient_history', 'Not enough history yet')}</p>) : (<>
              <p>
                {t('marketing_automation.predictive.ltv', 'Projected 12-month LTV')}:{' '}
                {data.predictive.contact?.projectedLtv == null
                    ? '—'
                    : new Intl.NumberFormat(undefined, { style: 'currency', currency: data.predictive.currency ?? 'PLN' }).format(data.predictive.contact.projectedLtv)}
                {' · '}
                {data.predictive.contact?.churnRisk}
              </p>
              {(data.predictive.contact?.why ?? []).length > 0 ? (<ul className="mt-1 list-disc pl-4 text-muted-foreground">
                  {(data.predictive.contact?.why ?? []).map((reason) => <li key={reason}>{reason}</li>)}
                </ul>) : null}
            </>)}
          {data.predictive.sto ? <p className="mt-2 text-muted-foreground">{data.predictive.sto.explanation}</p> : null}
        </div>) : null}
      {b2b?.invoiceGuard?.active ? (<Alert status="warning">
          <AlertDescription>
            {t('marketing_automation.v09.guards.invoice.crmBadge', 'Invoice Guard active')}
            {` · ${b2b.invoiceGuard.count} · ${b2b.invoiceGuard.totalBaseAmount}`}
            <ul className="mt-1 list-disc pl-4">
              {(b2b.invoiceGuard.invoices ?? []).map((invoice) => (<li key={String(invoice.invoiceNumber)}>{invoice.invoiceNumber} · {invoice.daysOverdue}d · {invoice.outstandingBaseAmount}</li>))}
            </ul>
          </AlertDescription>
        </Alert>) : null}
      {(b2b?.quotes ?? []).length > 0 ? <StatusBadge variant="warning">{t('marketing_automation.v09.b2b.openQuote', 'Open quote')}: {b2b?.quotes?.[0]?.quoteNumber}{b2b?.quotes?.[0]?.validUntil ? ` · ${new Date(b2b.quotes[0].validUntil as string).toLocaleDateString()}` : ''}</StatusBadge> : null}
      {(b2b?.recurrences ?? []).length > 0 ? <StatusBadge variant="neutral">{t('marketing_automation.v09.b2b.recurring', 'Recurring renewal')}: {b2b?.recurrences?.[0]?.nextInvoiceOn ? new Date(b2b.recurrences[0].nextInvoiceOn as string).toLocaleDateString() : ''}</StatusBadge> : null}
      {target.entityType === 'person' ? (<Button size="sm" variant="outline" onClick={() => void apiCall('/api/marketing_automation/privacy-compliance/export', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ scopeKind: 'subject', subjectEntityId: target.entityId, format: 'zip' }),
            })}>{t('marketing_automation.v09.privacy.crmExport', 'GDPR / PKE pack')}</Button>) : null}
      {data.serviceGuard?.active ? (<Alert status="warning">
          <AlertDescription>
            {t('marketing_automation.guards.serviceGuard.activeBadge', 'Service Guard active')}
            {data.serviceGuard.href ? <> · <Link href={data.serviceGuard.href}>{data.serviceGuard.label}</Link></> : null}
          </AlertDescription>
        </Alert>) : null}
      <div className="rounded-lg border p-4">
        <p className="text-sm text-muted-foreground">{t('marketing_automation.crmWidget.score', 'Engagement score')}</p>
        <div className="mt-2 flex items-center gap-3">
          <Progress value={score}/>
          <span className="text-sm font-semibold">{score} / 100</span>
          <StatusBadge variant={score >= 70 ? 'success' : score >= 30 ? 'warning' : 'neutral'}>{score >= 70 ? 'Gold' : score >= 30 ? 'Silver' : 'Bronze'}</StatusBadge>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <StatusBadge variant={consentVariant(email?.state ?? 'none')}>{t('marketing_automation.crmWidget.emailConsent', 'Email')}: {email?.state ?? t('marketing_automation.crmWidget.noDecision', 'No decision')}</StatusBadge>
          <StatusBadge variant={consentVariant(sms?.state ?? 'none')}>{t('marketing_automation.crmWidget.smsConsent', 'SMS')}: {sms?.state ?? t('marketing_automation.crmWidget.noDecision', 'No decision')}</StatusBadge>
          {data.openDeal ? <StatusBadge variant="warning">{t('marketing_automation.crmWidget.openDeal', 'Open deal')}</StatusBadge> : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" asChild><Link href="/backend/marketing/campaigns">{t('marketing_automation.crmWidget.addJourney', 'Add to journey')}</Link></Button>
          <Button size="sm" variant="outline" asChild><Link href="/backend/marketing/lists">{t('marketing_automation.crmWidget.addList', 'Add to static list')}</Link></Button>
        </div>
        {data.entityType === 'company' ? <p className="mt-2 text-sm text-muted-foreground">{t('marketing_automation.crmWidget.companyPeople', 'People in this company')}: {data.people.length}</p> : null}
      </div>
      {data.entityType === 'company' && data.buyingGroup ? (<div className="rounded-lg border p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="font-medium">{t('marketing_automation.abm.title', 'Buying group (ABM)')}</span>
            <StatusBadge variant={data.buyingGroup.active ? 'success' : 'neutral'}>{data.buyingGroup.activeCount}</StatusBadge>
          </div>
          <ul className="space-y-2 text-sm">
            {data.buyingGroup.members.map((member) => (<li key={member.personEntityId} className="rounded-md border border-border p-2">
                <Link className="font-medium underline" href={member.profileUrl ?? `/backend/customers/people/${member.personEntityId}`}>
                  {member.displayName ?? t('marketing_automation.abm.unnamed', 'Contact')}
                </Link>
                <div className="text-muted-foreground">
                  {roleLabel(t, member.role)} · {t('marketing_automation.abm.score', 'Score')} {member.score}
                  {member.lastActivity ? ` · ${t('marketing_automation.abm.lastActivity', 'Last activity')} ${new Date(member.lastActivity).toLocaleString()}` : ''}
                </div>
                <Button className="mt-2" size="sm" variant="outline" asChild>
                  <Link href="/backend/marketing/campaigns">{t('marketing_automation.crmWidget.addJourney', 'Add to journey')}</Link>
                </Button>
              </li>))}
          </ul>
        </div>) : null}
      {(data.salesReplyPauses ?? []).map((pause) => (<div key={pause.runId} className="rounded-md border px-3 py-2 text-sm">
          <StatusBadge variant="neutral">{pause.resumedAt ? t('marketing_automation.salesReplyPause.resumed', 'Resumed') : t('marketing_automation.salesReplyPause.paused', 'Paused after reply')}</StatusBadge>
          <span className="ml-2">
            {t('marketing_automation.salesReplyPause.description', 'Paused because the customer replied to sales')}
            {pause.campaignName ? ` · ${pause.campaignName}` : ''}
            {` · ${new Date(pause.pausedAt).toLocaleString()}`}
            {pause.resumeAt && !pause.resumedAt ? ` · ${t('marketing_automation.salesReplyPause.resumesAt', 'Resumes')} ${new Date(pause.resumeAt).toLocaleString()}` : ''}
          </span>
          {pause.messageUrl ? <Link className="ml-2 underline" href={pause.messageUrl}>{t('marketing_automation.salesReplyPause.viewMessage', 'View conversation')}</Link> : null}
          <Button className="ml-2" size="sm" variant="outline" onClick={async () => {
                const ok = await confirm({ text: t('marketing_automation.salesReplyPause.confirmResume', 'Resume this journey?') });
                if (!ok)
                    return;
                await apiCall(`/api/marketing_automation/runs/${pause.runId}/resume`, { method: 'POST' });
                void load();
            }}>{t('marketing_automation.salesReplyPause.resume', 'Resume journey')}</Button>
        </div>))}
      {ConfirmDialogElement}
      {data.journeys.length === 0 && data.messages.length === 0 ? (<EmptyState title={t('marketing_automation.crmWidget.empty', 'This contact has not been in a campaign yet.')}/>) : (<ul className="space-y-2 text-sm">
          {data.messages.map((message) => (<li key={message.id} className="rounded-md border px-3 py-2">
              <StatusBadge variant="neutral">{message.channel}</StatusBadge>
              <span className="ml-2">{message.status}</span>
              {message.suppressionReason ? <span className="ml-2 text-muted-foreground">{message.suppressionReason}</span> : null}
              <span className="ml-2 text-muted-foreground">{new Date(message.sentAt).toLocaleString()}</span>
            </li>))}
          {data.journeys.map((run) => (<li key={run.id}>{run.campaignName ?? run.id} — {run.status}</li>))}
        </ul>)}
    </div>);
}
