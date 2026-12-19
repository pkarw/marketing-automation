'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
export default function DeliverabilityPage() {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const runMutation = useMarketingMutation('deliverability');
    const [data, setData] = React.useState(null);
    const [failed, setFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/deliverability');
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    if (failed)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: t('marketing_automation.deliverability.loadFailed', 'Could not load deliverability.') }) }) }) });
    if (!data)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const pct = (value) => `${(value * 100).toFixed(2)}%`;
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx("h1", { className: "mb-3 text-lg font-semibold", children: t('marketing_automation.deliverability.title', 'Deliverability') }), _jsxs("div", { className: "mb-6 grid gap-3 md:grid-cols-4", children: [_jsx(Kpi, { label: t('marketing_automation.deliverability.bounceRate', 'Bounce rate'), value: pct(data.bounceRate) }), _jsx(Kpi, { label: t('marketing_automation.deliverability.complaintRate', 'Spam complaint rate'), value: pct(data.complaintRate), badge: data.complaintLevel }), _jsx(Kpi, { label: t('marketing_automation.deliverability.suppressions', 'Active suppressions'), value: String(data.activeSuppressions) }), _jsx(Kpi, { label: t('marketing_automation.deliverability.delivered', 'Delivered 30d'), value: String(data.delivered30d) })] }), data.complaintLevel !== 'ok' ? (_jsx(Alert, { status: data.complaintLevel === 'critical' ? 'error' : 'warning', children: _jsx(AlertDescription, { children: t('marketing_automation.deliverability.complaintWarn', 'Gmail and Yahoo warn at 0.1% and treat 0.3% as critical.') }) })) : null, _jsx("h2", { className: "mt-6 text-base font-semibold", children: t('marketing_automation.deliverability.suppressionList', 'Suppressions') }), data.suppressions.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.deliverability.noSuppressions', 'No suppressions.') }) : (_jsxs("table", { className: "mt-2 w-full text-sm", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "text-left", children: t('marketing_automation.forms.field.email', 'Email') }), _jsx("th", { children: t('marketing_automation.deliverability.reason', 'Reason') }), _jsx("th", { children: t('marketing_automation.deliverability.source', 'Source') }), _jsx("th", { children: t('marketing_automation.deliverability.date', 'Date') }), _jsx("th", {})] }) }), _jsx("tbody", { children: data.suppressions.map((row) => (_jsxs("tr", { children: [_jsx("td", { children: row.email }), _jsx("td", { children: row.reason }), _jsx("td", { children: row.source }), _jsx("td", { children: new Date(row.createdAt).toLocaleString() }), _jsx("td", { children: _jsx(Button, { size: "sm", variant: "outline", onClick: () => {
                                                void confirm({ text: t('marketing_automation.deliverability.liftConfirm', 'Lift this suppression?') }).then((ok) => {
                                                    if (!ok)
                                                        return;
                                                    void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability?id=${row.id}`, { method: 'DELETE' })).then(() => load());
                                                });
                                            }, children: t('marketing_automation.deliverability.lift', 'Lift suppression') }) })] }, row.id))) })] })), _jsx("h2", { className: "mt-6 text-base font-semibold", children: t('marketing_automation.deliverability.events', 'Recent ESP events') }), _jsx("ul", { className: "mt-2 space-y-1 text-sm", children: data.events.map((event) => _jsxs("li", { children: [event.provider, " \u00B7 ", event.kind, " \u00B7 ", new Date(event.createdAt).toLocaleString()] }, event.id)) }), _jsx("h2", { className: "mt-6 text-base font-semibold", children: t('marketing_automation.deliverability.webhooks', 'Webhook endpoints') }), _jsx("ul", { className: "mt-2 space-y-1 text-sm", children: Object.entries(data.webhooks).map(([provider, path]) => (_jsxs("li", { className: "flex items-center gap-2", children: [_jsxs("span", { children: [provider, ": ", path] }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => { void navigator.clipboard.writeText(path); }, children: t('marketing_automation.deliverability.copy', 'Copy') })] }, provider))) }), _jsxs("div", { className: "mt-6 grid gap-3 md:grid-cols-2", children: [_jsx(Alert, { status: "information", children: _jsx(AlertDescription, { children: t('marketing_automation.deliverability.recBounce', 'Keep hard bounces under 2% by confirming new signups.') }) }), _jsx(Alert, { status: "information", children: _jsx(AlertDescription, { children: t('marketing_automation.deliverability.recComplaint', 'Honor complaints immediately and never re-mail suppressed addresses.') }) })] }), ConfirmDialogElement] }) }));
}
function Kpi({ label, value, badge }) {
    return (_jsxs("div", { className: "rounded-lg border p-4", children: [_jsx("p", { className: "text-xs text-muted-foreground", children: label }), _jsx("p", { className: "text-xl font-semibold", children: value }), badge && badge !== 'ok' ? _jsx(StatusBadge, { variant: badge === 'critical' ? 'error' : 'warning', children: badge }) : null] }));
}
