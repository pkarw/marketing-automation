'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { ErrorMessage } from "@open-mercato/ui/backend/detail/ErrorMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
export default function MarketingConsentsPage() {
    const t = useT();
    const [items, setItems] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const [subjectEntityId, setSubjectEntityId] = React.useState('');
    const [state, setState] = React.useState('unsubscribed');
    const [reason, setReason] = React.useState('');
    const [saving, setSaving] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setError(null);
        const res = await apiCall('/api/marketing_automation/consents');
        if (!res.ok || !res.result) {
            setError('Failed to load consent records');
            setLoading(false);
            return;
        }
        setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleRecord(e) {
        e.preventDefault();
        if (!subjectEntityId.trim())
            return;
        setSaving(true);
        const res = await apiCall('/api/marketing_automation/consents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                subjectEntityId: subjectEntityId.trim(),
                channel: 'email',
                state,
                reason: reason.trim() || null,
                source: 'operator',
            }),
        });
        setSaving(false);
        if (!res.ok) {
            flash('Failed to record consent decision (check valid customer UUID)', 'error');
            return;
        }
        flash('Consent decision recorded in audit trail', 'success');
        setSubjectEntityId('');
        setReason('');
        void load();
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsxs("div", { className: "mb-4", children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: t('marketing_automation.nav.consents', 'Marketing Consents') }), _jsx("p", { className: "text-sm text-muted-foreground mt-1", children: "Honor opt-in and unsubscribe requests on a customer's behalf with an immutable audit trail." })] }), _jsx(MarketingSubNav, {}), _jsxs("form", { onSubmit: handleRecord, className: "rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-4", children: [_jsx(Input, { value: subjectEntityId, onChange: (e) => setSubjectEntityId(e.target.value), placeholder: "Customer UUID" }), _jsxs("select", { className: "rounded-md border border-border bg-background px-2.5 py-2 text-sm", value: state, onChange: (e) => setState(e.target.value), children: [_jsx("option", { value: "unsubscribed", children: "Unsubscribed (Drop sends)" }), _jsx("option", { value: "subscribed", children: "Subscribed (Allow sends)" })] }), _jsx(Input, { value: reason, onChange: (e) => setReason(e.target.value), placeholder: "Reason (e.g. Phone request)" }), _jsx(Button, { type: "submit", disabled: saving || !subjectEntityId.trim(), children: saving ? 'Recording...' : 'Record decision' })] }), loading ? (_jsx(LoadingMessage, { label: "Loading consents..." })) : error ? (_jsx(ErrorMessage, { label: error })) : items.length === 0 ? (_jsx(EmptyState, { title: "No consent decisions recorded yet", description: "Customer one-click unsubscribes and operator consent decisions appear here." })) : (_jsx("div", { className: "rounded-lg border border-border bg-card overflow-x-auto", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground", children: _jsxs("tr", { children: [_jsx("th", { className: "px-4 py-3", children: "Customer ID" }), _jsx("th", { className: "px-4 py-3", children: "Channel" }), _jsx("th", { className: "px-4 py-3", children: "State" }), _jsx("th", { className: "px-4 py-3", children: "Source" }), _jsx("th", { className: "px-4 py-3", children: "Reason" }), _jsx("th", { className: "px-4 py-3", children: "Updated" })] }) }), _jsx("tbody", { className: "divide-y divide-border", children: items.map((item) => (_jsxs("tr", { children: [_jsx("td", { className: "px-4 py-3 font-mono text-xs", children: item.subjectEntityId }), _jsx("td", { className: "px-4 py-3", children: item.channel }), _jsx("td", { className: "px-4 py-3", children: _jsx(Badge, { variant: item.state === 'unsubscribed' ? 'destructive' : 'default', children: item.state }) }), _jsx("td", { className: "px-4 py-3", children: item.source }), _jsx("td", { className: "px-4 py-3 text-muted-foreground", children: item.reason ?? '—' }), _jsx("td", { className: "px-4 py-3 text-xs text-muted-foreground", children: new Date(item.updatedAt).toLocaleString() })] }, item.id))) })] }) }))] }) }));
}
