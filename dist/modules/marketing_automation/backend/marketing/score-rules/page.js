'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
export default function MarketingScoreRulesPage() {
    const [items, setItems] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [name, setName] = React.useState('');
    const [points, setPoints] = React.useState('25');
    const [field, setField] = React.useState('orders.count');
    const [value, setValue] = React.useState('1');
    const load = React.useCallback(async () => {
        setLoading(true);
        const res = await apiCall('/api/marketing_automation/score-rules');
        if (res.ok && res.result)
            setItems(res.result.items);
        setLoading(false);
    }, []);
    React.useEffect(() => {
        void load();
    }, [load]);
    async function handleCreate(e) {
        e.preventDefault();
        if (!name.trim())
            return;
        const num = Number(value);
        const res = await apiCall('/api/marketing_automation/score-rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: name.trim(),
                points: Number(points) || 10,
                isEnabled: true,
                expression: { field, operator: field === 'tags' ? 'contains' : 'gte', value: Number.isFinite(num) && field !== 'tags' ? num : value },
            }),
        });
        if (!res.ok) {
            flash('Could not create score rule', 'error');
            return;
        }
        flash('Score rule created', 'success');
        setName('');
        void load();
    }
    async function handleDelete(id) {
        await apiCall(`/api/marketing_automation/score-rules?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        void load();
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsxs("div", { className: "mb-4", children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: "Lead Score Rules" }), _jsx("p", { className: "text-sm text-muted-foreground mt-1", children: "Award or deduct points automatically based on customer attributes and purchase behavior." })] }), _jsx(MarketingSubNav, {}), _jsxs("form", { onSubmit: handleCreate, className: "rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-5", children: [_jsx(Input, { value: name, onChange: (e) => setName(e.target.value), placeholder: "Rule name" }), _jsx(Input, { type: "number", value: points, onChange: (e) => setPoints(e.target.value), placeholder: "Points" }), _jsxs("select", { className: "rounded-md border border-border bg-background px-2.5 py-2 text-sm", value: field, onChange: (e) => setField(e.target.value), children: [_jsx("option", { value: "orders.count", children: "orders.count >=" }), _jsx("option", { value: "orders.totalGross", children: "orders.totalGross >=" }), _jsx("option", { value: "tags", children: "tags contains" }), _jsx("option", { value: "survey.nps", children: "survey.nps >=" })] }), _jsx(Input, { value: value, onChange: (e) => setValue(e.target.value), placeholder: "Threshold / tag" }), _jsx(Button, { type: "submit", disabled: !name.trim(), children: "Add rule" })] }), loading ? (_jsx(LoadingMessage, { label: "Loading score rules..." })) : items.length === 0 ? (_jsx(EmptyState, { title: "No score rules yet", description: "Create a scoring rule above to derive customer loyalty tiers (Bronze / Silver / Gold)." })) : (_jsx("div", { className: "rounded-lg border border-border bg-card overflow-x-auto", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground", children: _jsxs("tr", { children: [_jsx("th", { className: "px-4 py-3", children: "Rule" }), _jsx("th", { className: "px-4 py-3", children: "Points" }), _jsx("th", { className: "px-4 py-3", children: "Condition" }), _jsx("th", { className: "px-4 py-3", children: "Status" }), _jsx("th", { className: "px-4 py-3 text-right", children: "Actions" })] }) }), _jsx("tbody", { className: "divide-y divide-border", children: items.map((item) => (_jsxs("tr", { children: [_jsx("td", { className: "px-4 py-3 font-medium", children: item.name }), _jsx("td", { className: "px-4 py-3 tabular-nums font-semibold", children: item.points > 0 ? `+${item.points}` : item.points }), _jsx("td", { className: "px-4 py-3 font-mono text-xs text-muted-foreground", children: JSON.stringify(item.expression) }), _jsx("td", { className: "px-4 py-3", children: _jsx(Badge, { variant: item.isEnabled ? 'default' : 'secondary', children: item.isEnabled ? 'Enabled' : 'Disabled' }) }), _jsx("td", { className: "px-4 py-3 text-right", children: _jsx(Button, { size: "sm", variant: "ghost", onClick: () => handleDelete(item.id), children: "Delete" }) })] }, item.id))) })] }) }))] }) }));
}
