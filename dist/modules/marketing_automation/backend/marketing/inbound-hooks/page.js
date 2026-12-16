'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
export default function MarketingInboundHooksPage() {
    const [hooks, setHooks] = React.useState([]);
    const [campaigns, setCampaigns] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [name, setName] = React.useState('');
    const [campaignId, setCampaignId] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const [hooksRes, campaignsRes] = await Promise.all([
            apiCall('/api/marketing_automation/inbound-hooks'),
            apiCall('/api/marketing_automation/campaigns'),
        ]);
        if (hooksRes.ok && hooksRes.result)
            setHooks(hooksRes.result.items);
        if (campaignsRes.ok && campaignsRes.result) {
            setCampaigns(campaignsRes.result.items);
            if (!campaignId && campaignsRes.result.items[0])
                setCampaignId(campaignsRes.result.items[0].id);
        }
        setLoading(false);
    }, [campaignId]);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e) {
        e.preventDefault();
        if (!name.trim() || !campaignId)
            return;
        const res = await apiCall('/api/marketing_automation/inbound-hooks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim(), campaignId }),
        });
        if (!res.ok) {
            flash('Could not create inbound hook', 'error');
            return;
        }
        flash('Signed inbound hook created', 'success');
        setName('');
        void load();
    }
    async function handleDelete(id) {
        await apiCall(`/api/marketing_automation/inbound-hooks?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsxs("div", { className: "mb-4", children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: "Signed Inbound Webhooks" }), _jsx("p", { className: "text-sm text-muted-foreground mt-1", children: "Trigger marketing journeys from external apps using HMAC-signed webhook endpoints." })] }), _jsx(MarketingSubNav, {}), _jsxs("form", { onSubmit: handleCreate, className: "rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-3", children: [_jsx(Input, { value: name, onChange: (e) => setName(e.target.value), placeholder: "Hook name (e.g. Webinar signup)" }), _jsxs("select", { className: "rounded-md border border-border bg-background px-2.5 py-2 text-sm", value: campaignId, onChange: (e) => setCampaignId(e.target.value), children: [_jsx("option", { value: "", children: "Select campaign..." }), campaigns.map((c) => (_jsx("option", { value: c.id, children: c.name }, c.id)))] }), _jsx(Button, { type: "submit", disabled: !name.trim() || !campaignId, children: "Create inbound hook" })] }), loading ? (_jsx(LoadingMessage, { label: "Loading inbound hooks..." })) : hooks.length === 0 ? (_jsx(EmptyState, { title: "No inbound hooks yet", description: "Create a signed inbound webhook above to start journeys from external events." })) : (_jsx("div", { className: "rounded-lg border border-border bg-card overflow-x-auto", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground", children: _jsxs("tr", { children: [_jsx("th", { className: "px-4 py-3", children: "Hook" }), _jsx("th", { className: "px-4 py-3", children: "Campaign" }), _jsx("th", { className: "px-4 py-3", children: "Received" }), _jsx("th", { className: "px-4 py-3", children: "Signed Endpoint" }), _jsx("th", { className: "px-4 py-3 text-right", children: "Actions" })] }) }), _jsx("tbody", { className: "divide-y divide-border", children: hooks.map((h) => (_jsxs("tr", { children: [_jsx("td", { className: "px-4 py-3 font-medium", children: h.name }), _jsx("td", { className: "px-4 py-3", children: h.campaignName }), _jsx("td", { className: "px-4 py-3 tabular-nums", children: h.receivedCount }), _jsx("td", { className: "px-4 py-3 font-mono text-xs truncate max-w-xs", children: h.signedPath ?? 'Configure tracking secret' }), _jsx("td", { className: "px-4 py-3 text-right", children: _jsx(Button, { size: "sm", variant: "ghost", onClick: () => handleDelete(h.id), children: "Revoke" }) })] }, h.id))) })] }) }))] }) }));
}
