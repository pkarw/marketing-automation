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
export default function MarketingSegmentsPage() {
    const [items, setItems] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [slug, setSlug] = React.useState('');
    const [name, setName] = React.useState('');
    const [field, setField] = React.useState('orders.count');
    const [operator, setOperator] = React.useState('gte');
    const [value, setValue] = React.useState('2');
    const load = React.useCallback(async () => {
        setLoading(true);
        const res = await apiCall('/api/marketing_automation/segments');
        if (res.ok && res.result)
            setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e) {
        e.preventDefault();
        if (!slug.trim() || !name.trim())
            return;
        const num = Number(value);
        const res = await apiCall('/api/marketing_automation/segments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                slug: slug.trim().toLowerCase(),
                name: name.trim(),
                expression: { field, operator, value: Number.isFinite(num) && value.trim() !== '' ? num : value },
            }),
        });
        if (!res.ok) {
            flash('Could not create segment', 'error');
            return;
        }
        flash('Segment created', 'success');
        setSlug('');
        setName('');
        void load();
    }
    async function handleDelete(id) {
        await apiCall(`/api/marketing_automation/segments?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsxs("div", { className: "mb-4", children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: "Saved Segments" }), _jsx("p", { className: "text-sm text-muted-foreground mt-1", children: "Define reusable dynamic customer segments referenced across campaign audiences." })] }), _jsx(MarketingSubNav, {}), _jsxs("form", { onSubmit: handleCreate, className: "rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-6", children: [_jsx(Input, { value: slug, onChange: (e) => setSlug(e.target.value), placeholder: "slug (e.g. vip-buyers)" }), _jsx(Input, { value: name, onChange: (e) => setName(e.target.value), placeholder: "Segment name" }), _jsxs("select", { className: "rounded-md border border-border bg-background px-2.5 py-2 text-sm", value: field, onChange: (e) => setField(e.target.value), children: [_jsx("option", { value: "orders.count", children: "orders.count" }), _jsx("option", { value: "orders.totalGross", children: "orders.totalGross" }), _jsx("option", { value: "orders.daysSinceLast", children: "orders.daysSinceLast" }), _jsx("option", { value: "score.points", children: "score.points" }), _jsx("option", { value: "tags", children: "tags" })] }), _jsxs("select", { className: "rounded-md border border-border bg-background px-2.5 py-2 text-sm", value: operator, onChange: (e) => setOperator(e.target.value), children: [_jsx("option", { value: "gte", children: ">=" }), _jsx("option", { value: "gt", children: ">" }), _jsx("option", { value: "eq", children: "=" }), _jsx("option", { value: "contains", children: "contains" })] }), _jsx(Input, { value: value, onChange: (e) => setValue(e.target.value), placeholder: "Value" }), _jsx(Button, { type: "submit", disabled: !slug.trim() || !name.trim(), children: "Add segment" })] }), loading ? (_jsx(LoadingMessage, { label: "Loading segments..." })) : items.length === 0 ? (_jsx(EmptyState, { title: "No saved segments yet", description: "Create a dynamic segment above to reuse audience criteria across campaigns." })) : (_jsx("div", { className: "rounded-lg border border-border bg-card overflow-x-auto", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground", children: _jsxs("tr", { children: [_jsx("th", { className: "px-4 py-3", children: "Slug" }), _jsx("th", { className: "px-4 py-3", children: "Name" }), _jsx("th", { className: "px-4 py-3", children: "Rule" }), _jsx("th", { className: "px-4 py-3 text-right", children: "Actions" })] }) }), _jsx("tbody", { className: "divide-y divide-border", children: items.map((item) => (_jsxs("tr", { children: [_jsx("td", { className: "px-4 py-3 font-mono text-xs", children: item.slug }), _jsx("td", { className: "px-4 py-3 font-medium", children: item.name }), _jsx("td", { className: "px-4 py-3 font-mono text-xs text-muted-foreground", children: JSON.stringify(item.expression) }), _jsx("td", { className: "px-4 py-3 text-right", children: _jsx(Button, { size: "sm", variant: "ghost", onClick: () => handleDelete(item.id), children: "Delete" }) })] }, item.id))) })] }) }))] }) }));
}
