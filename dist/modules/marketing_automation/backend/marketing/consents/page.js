'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { CustomerPicker } from "../../../components/CustomerPicker.js";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { TourTriggerButton } from "../../../components/TourTriggerButton.js";
import { BrandSwitcher, readBrandContext } from "../../../components/BrandSwitcher.js";
import { formatDateTime } from "@open-mercato/shared/lib/time";
function formatConsentUpdatedAt(value) {
    if (!value)
        return '—';
    const formatted = formatDateTime(value);
    if (formatted)
        return formatted;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
export default function ConsentsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('consents');
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [state, setState] = React.useState('');
    const [channel, setChannel] = React.useState('email');
    const [query, setQuery] = React.useState('');
    const [customerId, setCustomerId] = React.useState('');
    const [decision, setDecision] = React.useState('unsubscribed');
    const [reason, setReason] = React.useState('');
    const [csv, setCsv] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const params = new URLSearchParams({ channel, page: '1', pageSize: '50' });
        if (state)
            params.set('state', state);
        if (query.trim())
            params.set('q', query.trim());
        const salesChannelId = readBrandContext();
        if (salesChannelId)
            params.set('salesChannelId', salesChannelId);
        const response = await apiCall(`/api/marketing_automation/consents?${params.toString()}`);
        if (response.ok && response.result)
            setData(response.result);
        setLoading(false);
    }, [channel, state, query]);
    React.useEffect(() => { void load(); }, [load]);
    const record = async () => {
        if (!customerId)
            return;
        try {
            await runMutation(() => apiCallOrThrow(`/api/marketing_automation/customers/${customerId}/consent`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ channel: 'email', state: decision, reason }),
            }));
            flash(t('marketing_automation.consents.saved', 'Decision recorded.'), 'success');
            await load();
        }
        catch {
            flash(t('marketing_automation.consents.saveFailed', 'Could not record that decision.'), 'error');
        }
    };
    const importList = async () => {
        if (!csv.trim() || !reason.trim())
            return;
        try {
            await runMutation(() => apiCallOrThrow('/api/marketing_automation/consent/import', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ csv, reason }),
            }));
            flash(t('marketing_automation.consents.imported', 'Suppression list imported.'), 'success');
            setCsv('');
            await load();
        }
        catch {
            flash(t('marketing_automation.consents.importFailed', 'Could not import that list.'), 'error');
        }
    };
    const columns = React.useMemo(() => [
        {
            id: 'customer',
            header: t('marketing_automation.consents.column.customer', 'Customer'),
            cell: ({ row }) => (_jsx("a", { className: "underline", href: `/backend/marketing/customers/${row.original.subjectEntityId}`, children: row.original.displayName || row.original.email || row.original.subjectEntityId })),
        },
        { accessorKey: 'channel', header: t('marketing_automation.consents.column.channel', 'Channel'), cell: ({ row }) => t(`marketing_automation.playbooks.channel.${row.original.channel}`, row.original.channel === 'web_push' ? 'Web Push' : row.original.channel) },
        {
            id: 'state',
            header: t('marketing_automation.consents.column.state', 'Status'),
            cell: ({ row }) => (_jsx(StatusBadge, { variant: row.original.state === 'subscribed' ? 'success' : 'warning', children: t(`marketing_automation.audience.consentState.${row.original.state}`, row.original.state) })),
        },
        { accessorKey: 'source', header: t('marketing_automation.consents.column.source', 'Source') },
        { accessorKey: 'reason', header: t('marketing_automation.consents.column.reason', 'Reason') },
        {
            accessorKey: 'updatedAt',
            header: t('marketing_automation.consents.column.updated', 'Updated'),
            cell: ({ row }) => formatConsentUpdatedAt(row.original.updatedAt),
        },
    ], [t]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs("div", { className: "mb-3 flex flex-wrap items-center justify-between gap-2", "data-tour": "marketing_automation.consents.undo-banner-area", children: [_jsx(TourTriggerButton, { tourId: "marketing_automation.privacy-undo" }), _jsx("a", { className: "text-sm underline", href: "/backend/marketing/privacy-compliance", "data-tour": "marketing_automation.privacy.compliance-tab", children: t('marketing_automation.v09.privacy.nav', 'Privacy and compliance') })] }), data?.legacyUpgrade ? (_jsx("div", { className: "mb-4 rounded-md border border-amber-400 bg-amber-500/10 p-3 text-sm", children: t('marketing_automation.consents.legacy', 'No recorded decision currently still allows sending. Change this under Settings.') })) : null, _jsxs("div", { className: "mb-4 grid gap-3 sm:grid-cols-3", children: [_jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.consents.subscribed', 'Subscribed') }), _jsx("div", { className: "text-2xl font-semibold tabular-nums", children: data?.counts.subscribed ?? '—' })] }), _jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.consents.unsubscribed', 'Unsubscribed / suppression') }), _jsx("div", { className: "text-2xl font-semibold tabular-nums", children: data?.counts.unsubscribed ?? '—' })] }), _jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.consents.unrecorded', 'No decision recorded') }), _jsx("div", { className: "text-2xl font-semibold tabular-nums", children: data?.counts.unrecorded ?? '—' })] })] }), _jsxs("div", { className: "mb-3 flex flex-wrap gap-2", children: [_jsx(Input, { value: query, onChange: (event) => setQuery(event.target.value), placeholder: t('marketing_automation.consents.search', 'Search name or email') }), _jsxs(Select, { value: state || 'any', onValueChange: (value) => setState(value === 'any' ? '' : value), children: [_jsx(SelectTrigger, { className: "w-48", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "any", children: t('marketing_automation.consents.anyState', 'Any status') }), _jsx(SelectItem, { value: "subscribed", children: t('marketing_automation.audience.consentState.subscribed', 'Subscribed') }), _jsx(SelectItem, { value: "unsubscribed", children: t('marketing_automation.audience.consentState.unsubscribed', 'Unsubscribed') })] })] }), _jsxs(Select, { value: channel, onValueChange: setChannel, children: [_jsx(SelectTrigger, { className: "w-48", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "email", children: t('marketing_automation.playbooks.channel.email', 'Email') }), _jsx(SelectItem, { value: "sms", children: t('marketing_automation.playbooks.channel.sms', 'SMS') }), _jsx(SelectItem, { value: "push", children: t('marketing_automation.consents.channel.push', 'Staff push') }), _jsx(SelectItem, { value: "whatsapp", children: t('marketing_automation.playbooks.channel.whatsapp', 'WhatsApp') }), _jsx(SelectItem, { value: "web_push", children: t('marketing_automation.playbooks.channel.web_push', 'Web Push') })] })] })] }), loading && !data ? _jsx(LoadingMessage, { label: t('marketing_automation.consents.loading', 'Loading consent…') }) : null, _jsx("div", { className: "mb-2 text-sm font-medium", "data-tour": "marketing_automation.consents.status-table", children: t('marketing_automation.consents.column.state', 'Status') }), data ? (_jsx(DataTable, { columns: columns, data: data.items })) : !loading ? _jsx(ErrorMessage, { label: t('marketing_automation.consents.loadFailed', 'Could not load consent.') }) : null, data?.searchTruncated ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.consents.truncated', 'The search looked at the first 500 matching records.') })) : null, _jsxs("div", { className: "mt-6 grid gap-6 lg:grid-cols-2", children: [_jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsx("div", { className: "text-sm font-medium", children: t('marketing_automation.consents.record', 'Record a customer decision') }), _jsx(CustomerPicker, { value: customerId, onChange: (id) => setCustomerId(id) }), _jsxs("select", { className: "rounded-md border border-border bg-background px-2 py-1 text-sm", value: decision, onChange: (event) => setDecision(event.target.value), children: [_jsx("option", { value: "subscribed", children: t('marketing_automation.audience.consentState.subscribed', 'Subscribed') }), _jsx("option", { value: "unsubscribed", children: t('marketing_automation.audience.consentState.unsubscribed', 'Unsubscribed') })] }), _jsx(Input, { value: reason, onChange: (event) => setReason(event.target.value), placeholder: t('marketing_automation.consents.reason', 'Reason') }), _jsx(Button, { type: "button", onClick: () => void record(), children: t('marketing_automation.consents.record', 'Record a customer decision') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsx("div", { className: "text-sm font-medium", children: t('marketing_automation.consents.import', 'Import a suppression list') }), _jsx(Label, { htmlFor: "suppression-reason", children: t('marketing_automation.consents.reason', 'Reason') }), _jsx(Input, { id: "suppression-reason", value: reason, onChange: (event) => setReason(event.target.value) }), _jsx(Textarea, { value: csv, onChange: (event) => setCsv(event.target.value), rows: 6, placeholder: "email@example.com" }), _jsx(Button, { type: "button", variant: "outline", onClick: () => void importList(), children: t('marketing_automation.consents.import', 'Import a suppression list') })] })] })] }) }));
}
