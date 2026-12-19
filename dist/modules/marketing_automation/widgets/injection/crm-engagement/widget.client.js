'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
import { ensureMarketingAiUiPartsRegistered } from "../../../lib/ai/register-ui-parts.client.js";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
function roleLabel(t, role) {
    if (!role)
        return t('marketing_automation.abm.anyRole', 'Any role');
    const key = `marketing_automation.abm.role.${role}`;
    const fallback = role.replace(/_/g, ' ');
    return t(key, fallback);
}
function targetOf(context) {
    const kind = typeof context?.resourceKind === 'string' ? context.resourceKind : '';
    const entityId = typeof context?.resourceId === 'string' ? context.resourceId : '';
    const entityType = kind.replace('customers.', '');
    if (!entityId || !['person', 'company', 'deal'].includes(entityType))
        return null;
    return { entityType, entityId };
}
function consentVariant(state) {
    if (state === 'subscribed')
        return 'success';
    if (state === 'unsubscribed')
        return 'error';
    if (state === 'pending_confirmation' || state === 'pending')
        return 'warning';
    return 'neutral';
}
export default function CrmEngagementWidget({ context, }) {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    React.useEffect(() => { ensureMarketingAiUiPartsRegistered(); }, []);
    const target = targetOf(context);
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [loyalty, setLoyalty] = React.useState(null);
    const [b2b, setB2b] = React.useState(null);
    const load = React.useCallback(async () => {
        if (!target) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setFailed(false);
        const result = await apiCall(`/api/marketing_automation/crm/engagement?entityType=${target.entityType}&entityId=${target.entityId}`);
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
        void apiCall(`/api/marketing_automation/loyalty/customers/${target.entityId}`).then((result) => {
            if (result.ok && result.result)
                setLoyalty(result.result);
        });
    }, [target?.entityId, target?.entityType]);
    React.useEffect(() => {
        if (!target)
            return;
        void apiCall(`/api/marketing_automation/crm/b2b?entityId=${target.entityId}`).then((result) => {
            if (result.ok && result.result)
                setB2b(result.result);
        });
    }, [target?.entityId, target?.entityType]);
    if (!target) {
        return _jsx(EmptyState, { title: t('marketing_automation.crmWidget.noPerson', 'Link a person to see marketing activity.') });
    }
    if (loading)
        return _jsx(Spinner, {});
    if (failed || !data) {
        return (_jsxs("div", { className: "space-y-2", children: [_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.crmWidget.loadFailed', 'Could not load marketing activity.') }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })] }));
    }
    const score = Math.max(0, Math.min(100, data.score ?? 0));
    const email = data.consent.find((row) => row.channel === 'email');
    const sms = data.consent.find((row) => row.channel === 'sms');
    return (_jsxs("div", { className: "space-y-4", children: [data.entityType === 'deal' && data.openDeal ? (_jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.crmWidget.dealGuard', 'Smart Guard can pause promotional marketing for people on this deal.') }) })) : null, loyalty?.loyalty?.account ? (_jsxs("div", { className: "rounded-lg border p-4 text-sm", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v08.loyalty.crmTitle', 'Loyalty and VIP tier') }), _jsxs("p", { children: [loyalty.loyalty.account.availablePoints ?? 0, " \u00B7 ", loyalty.loyalty.account.tierKey] }), loyalty.fatigue ? (_jsxs("p", { children: [t('marketing_automation.v08.fatigue.crmUsageSummary', 'Communication budget'), ": ", loyalty.fatigue.used7d ?? 0, "/", loyalty.fatigue.max7d ?? 0] })) : null, (loyalty.zeroParty ?? []).length > 0 ? _jsxs("p", { children: [t('marketing_automation.v08.quiz.crmAnswers', 'Zero-party answers'), ": ", loyalty.zeroParty?.length] }) : null] })) : null, data.holdout?.active ? (_jsxs(StatusBadge, { variant: "warning", children: [t('marketing_automation.crmWidget.holdout', 'Holdout'), ": ", data.holdout.name, data.holdout.endsAt ? ` (${data.holdout.endsAt.slice(0, 10)})` : ''] })) : null, data.predictive ? (_jsxs("div", { className: "rounded-lg border p-4 text-sm", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.predictive.crmTitle', 'Prediction and send time') }), data.predictive.collecting ? (_jsx("p", { children: t('marketing_automation.predictive.insufficient_history', 'Not enough history yet') })) : (_jsxs(_Fragment, { children: [_jsxs("p", { children: [t('marketing_automation.predictive.ltv', 'Projected 12-month LTV'), ":", ' ', data.predictive.contact?.projectedLtv == null
                                        ? '—'
                                        : new Intl.NumberFormat(undefined, { style: 'currency', currency: data.predictive.currency ?? 'PLN' }).format(data.predictive.contact.projectedLtv), ' · ', data.predictive.contact?.churnRisk] }), (data.predictive.contact?.why ?? []).length > 0 ? (_jsx("ul", { className: "mt-1 list-disc pl-4 text-muted-foreground", children: (data.predictive.contact?.why ?? []).map((reason) => _jsx("li", { children: reason }, reason)) })) : null] })), data.predictive.sto ? _jsx("p", { className: "mt-2 text-muted-foreground", children: data.predictive.sto.explanation }) : null] })) : null, b2b?.invoiceGuard?.active ? (_jsx(Alert, { status: "warning", children: _jsxs(AlertDescription, { children: [t('marketing_automation.v09.guards.invoice.crmBadge', 'Invoice Guard active'), ` · ${b2b.invoiceGuard.count} · ${b2b.invoiceGuard.totalBaseAmount}`, _jsx("ul", { className: "mt-1 list-disc pl-4", children: (b2b.invoiceGuard.invoices ?? []).map((invoice) => (_jsxs("li", { children: [invoice.invoiceNumber, " \u00B7 ", invoice.daysOverdue, "d \u00B7 ", invoice.outstandingBaseAmount] }, String(invoice.invoiceNumber)))) })] }) })) : null, (b2b?.quotes ?? []).length > 0 ? _jsxs(StatusBadge, { variant: "warning", children: [t('marketing_automation.v09.b2b.openQuote', 'Open quote'), ": ", b2b?.quotes?.[0]?.quoteNumber, b2b?.quotes?.[0]?.validUntil ? ` · ${new Date(b2b.quotes[0].validUntil).toLocaleDateString()}` : ''] }) : null, (b2b?.recurrences ?? []).length > 0 ? _jsxs(StatusBadge, { variant: "neutral", children: [t('marketing_automation.v09.b2b.recurring', 'Recurring renewal'), ": ", b2b?.recurrences?.[0]?.nextInvoiceOn ? new Date(b2b.recurrences[0].nextInvoiceOn).toLocaleDateString() : ''] }) : null, target.entityType === 'person' ? (_jsx(Button, { size: "sm", variant: "outline", onClick: () => void apiCall('/api/marketing_automation/privacy-compliance/export', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ scopeKind: 'subject', subjectEntityId: target.entityId, format: 'zip' }),
                }), children: t('marketing_automation.v09.privacy.crmExport', 'GDPR / PKE pack') })) : null, data.serviceGuard?.active ? (_jsx(Alert, { status: "warning", children: _jsxs(AlertDescription, { children: [t('marketing_automation.guards.serviceGuard.activeBadge', 'Service Guard active'), data.serviceGuard.href ? _jsxs(_Fragment, { children: [" \u00B7 ", _jsx(Link, { href: data.serviceGuard.href, children: data.serviceGuard.label })] }) : null] }) })) : null, _jsxs("div", { className: "rounded-lg border p-4", children: [_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.crmWidget.score', 'Engagement score') }), _jsxs("div", { className: "mt-2 flex items-center gap-3", children: [_jsx(Progress, { value: score }), _jsxs("span", { className: "text-sm font-semibold", children: [score, " / 100"] }), _jsx(StatusBadge, { variant: score >= 70 ? 'success' : score >= 30 ? 'warning' : 'neutral', children: score >= 70 ? 'Gold' : score >= 30 ? 'Silver' : 'Bronze' })] }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [_jsxs(StatusBadge, { variant: consentVariant(email?.state ?? 'none'), children: [t('marketing_automation.crmWidget.emailConsent', 'Email'), ": ", email?.state ?? t('marketing_automation.crmWidget.noDecision', 'No decision')] }), _jsxs(StatusBadge, { variant: consentVariant(sms?.state ?? 'none'), children: [t('marketing_automation.crmWidget.smsConsent', 'SMS'), ": ", sms?.state ?? t('marketing_automation.crmWidget.noDecision', 'No decision')] }), data.openDeal ? _jsx(StatusBadge, { variant: "warning", children: t('marketing_automation.crmWidget.openDeal', 'Open deal') }) : null] }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [_jsx(Button, { size: "sm", asChild: true, children: _jsx(Link, { href: "/backend/marketing/campaigns", children: t('marketing_automation.crmWidget.addJourney', 'Add to journey') }) }), _jsx(Button, { size: "sm", variant: "outline", asChild: true, children: _jsx(Link, { href: "/backend/marketing/lists", children: t('marketing_automation.crmWidget.addList', 'Add to static list') }) })] }), data.entityType === 'company' ? _jsxs("p", { className: "mt-2 text-sm text-muted-foreground", children: [t('marketing_automation.crmWidget.companyPeople', 'People in this company'), ": ", data.people.length] }) : null] }), data.entityType === 'company' && data.buyingGroup ? (_jsxs("div", { className: "rounded-lg border p-4", children: [_jsxs("div", { className: "mb-2 flex items-center gap-2", children: [_jsx("span", { className: "font-medium", children: t('marketing_automation.abm.title', 'Buying group (ABM)') }), _jsx(StatusBadge, { variant: data.buyingGroup.active ? 'success' : 'neutral', children: data.buyingGroup.activeCount })] }), _jsx("ul", { className: "space-y-2 text-sm", children: data.buyingGroup.members.map((member) => (_jsxs("li", { className: "rounded-md border border-border p-2", children: [_jsx(Link, { className: "font-medium underline", href: member.profileUrl ?? `/backend/customers/people/${member.personEntityId}`, children: member.displayName ?? t('marketing_automation.abm.unnamed', 'Contact') }), _jsxs("div", { className: "text-muted-foreground", children: [roleLabel(t, member.role), " \u00B7 ", t('marketing_automation.abm.score', 'Score'), " ", member.score, member.lastActivity ? ` · ${t('marketing_automation.abm.lastActivity', 'Last activity')} ${new Date(member.lastActivity).toLocaleString()}` : ''] }), _jsx(Button, { className: "mt-2", size: "sm", variant: "outline", asChild: true, children: _jsx(Link, { href: "/backend/marketing/campaigns", children: t('marketing_automation.crmWidget.addJourney', 'Add to journey') }) })] }, member.personEntityId))) })] })) : null, (data.salesReplyPauses ?? []).map((pause) => (_jsxs("div", { className: "rounded-md border px-3 py-2 text-sm", children: [_jsx(StatusBadge, { variant: "neutral", children: pause.resumedAt ? t('marketing_automation.salesReplyPause.resumed', 'Resumed') : t('marketing_automation.salesReplyPause.paused', 'Paused after reply') }), _jsxs("span", { className: "ml-2", children: [t('marketing_automation.salesReplyPause.description', 'Paused because the customer replied to sales'), pause.campaignName ? ` · ${pause.campaignName}` : '', ` · ${new Date(pause.pausedAt).toLocaleString()}`, pause.resumeAt && !pause.resumedAt ? ` · ${t('marketing_automation.salesReplyPause.resumesAt', 'Resumes')} ${new Date(pause.resumeAt).toLocaleString()}` : ''] }), pause.messageUrl ? _jsx(Link, { className: "ml-2 underline", href: pause.messageUrl, children: t('marketing_automation.salesReplyPause.viewMessage', 'View conversation') }) : null, _jsx(Button, { className: "ml-2", size: "sm", variant: "outline", onClick: async () => {
                            const ok = await confirm({ text: t('marketing_automation.salesReplyPause.confirmResume', 'Resume this journey?') });
                            if (!ok)
                                return;
                            await apiCall(`/api/marketing_automation/runs/${pause.runId}/resume`, { method: 'POST' });
                            void load();
                        }, children: t('marketing_automation.salesReplyPause.resume', 'Resume journey') })] }, pause.runId))), ConfirmDialogElement, data.journeys.length === 0 && data.messages.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.crmWidget.empty', 'This contact has not been in a campaign yet.') })) : (_jsxs("ul", { className: "space-y-2 text-sm", children: [data.messages.map((message) => (_jsxs("li", { className: "rounded-md border px-3 py-2", children: [_jsx(StatusBadge, { variant: "neutral", children: message.channel }), _jsx("span", { className: "ml-2", children: message.status }), message.suppressionReason ? _jsx("span", { className: "ml-2 text-muted-foreground", children: message.suppressionReason }) : null, _jsx("span", { className: "ml-2 text-muted-foreground", children: new Date(message.sentAt).toLocaleString() })] }, message.id))), data.journeys.map((run) => (_jsxs("li", { children: [run.campaignName ?? run.id, " \u2014 ", run.status] }, run.id)))] }))] }));
}
