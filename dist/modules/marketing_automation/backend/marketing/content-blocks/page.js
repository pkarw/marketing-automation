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
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
export default function MarketingContentBlocksPage() {
    const [items, setItems] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [key, setKey] = React.useState('');
    const [name, setName] = React.useState('');
    const [html, setHtml] = React.useState('');
    const load = React.useCallback(async () => {
        setLoading(true);
        const res = await apiCall('/api/marketing_automation/content-blocks');
        if (res.ok && res.result)
            setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e) {
        e.preventDefault();
        if (!key.trim() || !name.trim() || !html.trim())
            return;
        const res = await apiCall('/api/marketing_automation/content-blocks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: key.trim().toLowerCase(), name: name.trim(), html }),
        });
        if (!res.ok) {
            flash('Could not save content block', 'error');
            return;
        }
        flash('Content block saved — embed with {{block:' + key.trim().toLowerCase() + '}}', 'success');
        setKey('');
        setName('');
        setHtml('');
        void load();
    }
    async function handleDelete(id) {
        await apiCall(`/api/marketing_automation/content-blocks?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsxs("div", { className: "mb-4", children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: "Reusable Content Blocks" }), _jsxs("p", { className: "text-sm text-muted-foreground mt-1", children: ["Author shared headers, footers, or promo banners and embed them in emails with", ' ', _jsx("code", { className: "rounded bg-muted px-1 py-0.5 text-xs", children: '{{block:key}}' }), "."] })] }), _jsx(MarketingSubNav, {}), _jsxs("form", { onSubmit: handleCreate, className: "rounded-lg border border-border bg-card p-4 mb-6 space-y-3", children: [_jsxs("div", { className: "grid gap-3 md:grid-cols-2", children: [_jsx(Input, { value: key, onChange: (e) => setKey(e.target.value), placeholder: "Block key (e.g. brand-footer)" }), _jsx(Input, { value: name, onChange: (e) => setName(e.target.value), placeholder: "Display name" })] }), _jsx(Textarea, { rows: 3, value: html, onChange: (e) => setHtml(e.target.value), placeholder: "<p>Shared HTML snippet...</p>" }), _jsx(Button, { type: "submit", disabled: !key.trim() || !name.trim() || !html.trim(), children: "Save block" })] }), loading ? (_jsx(LoadingMessage, { label: "Loading content blocks..." })) : items.length === 0 ? (_jsx(EmptyState, { title: "No content blocks yet", description: "Save a reusable HTML block above to share across email steps." })) : (_jsx("div", { className: "grid gap-3 md:grid-cols-2", children: items.map((item) => (_jsxs("div", { className: "rounded-lg border border-border bg-card p-4 space-y-2", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsxs("div", { children: [_jsx("div", { className: "font-medium", children: item.name }), _jsx("div", { className: "text-xs font-mono text-muted-foreground", children: `{{block:${item.key}}}` })] }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => handleDelete(item.id), children: "Delete" })] }), _jsx("pre", { className: "rounded bg-muted/40 p-2 text-xs overflow-x-auto", children: item.html })] }, item.id))) }))] }) }));
}
