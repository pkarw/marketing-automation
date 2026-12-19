"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
function formatImpact(value, currency) {
    if (!value)
        return null;
    const amount = Number(value);
    if (!Number.isFinite(amount))
        return value;
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'PLN' }).format(amount);
    }
    catch {
        return `${currency || 'PLN'} ${amount.toFixed(2)}`;
    }
}
function rationale(signal) {
    const evidence = signal.evidence ?? {};
    if (typeof evidence.dropPercent === 'number')
        return `${Math.round(Math.abs(evidence.dropPercent) * 100)}%`;
    if (typeof evidence.moved === 'number')
        return String(evidence.moved);
    if (typeof evidence.bounceRate === 'number')
        return `${Math.round(evidence.bounceRate * 1000) / 10}%`;
    if (typeof evidence.onHand === 'number')
        return String(evidence.onHand);
    return signal.title;
}
export default function GrowthBriefingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('growth');
    const [data, setData] = React.useState(null);
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/growth/signals');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const act = async (id, action) => {
        await runMutation(() => apiCall(`/api/marketing_automation/growth/signals/${id}/action`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action }),
        }));
        await load();
    };
    if (!data)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const visible = data.signals.filter((row) => row.status === 'open' || row.status === 'drafted');
    const kindLabel = (kind) => t(`marketing_automation.v08.growth.kind.${kind}`, kind);
    const priorityLabel = (priority) => t(`marketing_automation.v08.growth.priority.${priority}`, priority);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsx("div", { className: "mb-4 flex gap-2", children: _jsx(Button, { onClick: () => { void runMutation(() => apiCall('/api/marketing_automation/growth/scan', { method: 'POST' })).then(() => load()); }, children: t('marketing_automation.v08.growth.scan', 'Scan now') }) }), data.collecting ? (_jsxs("div", { className: "mb-4 space-y-2 rounded-lg border p-4", children: [_jsx(EmptyState, { title: t('marketing_automation.v08.growth.collecting', 'Collecting a 14-day baseline before anomalies can fire.') }), _jsxs("p", { className: "text-sm text-muted-foreground", children: [t('marketing_automation.v08.growth.collectingProgress', 'Baseline day'), " ", data.baselineDays, " / ", data.requiredDays] }), _jsx(Progress, { value: Math.min(100, Math.round((data.baselineDays / Math.max(1, data.requiredDays)) * 100)) })] })) : null, visible.length === 0 ? (data.collecting ? null : (_jsx(EmptyState, { title: t('marketing_automation.v08.growth.healthy', 'Revenue, deliverability and stock are within the normal range.') }))) : (_jsx("div", { className: "space-y-3", children: visible.map((signal) => {
                        const impact = formatImpact(signal.estimatedImpact, data.currency);
                        const reviewUrl = signal.plan?.reviewUrl;
                        return (_jsxs("div", { className: "rounded-lg border p-4", children: [_jsxs("div", { className: "mb-2 flex flex-wrap items-center gap-2", children: [_jsx(StatusBadge, { variant: signal.priority === 'critical' ? 'error' : 'warning', children: priorityLabel(signal.priority) }), _jsx(StatusBadge, { variant: "neutral", children: kindLabel(signal.kind) })] }), _jsx("div", { className: "font-medium", children: t(`marketing_automation.v08.growth.title.${signal.kind}`, signal.title) }), _jsxs("p", { className: "mt-2 text-sm text-muted-foreground", children: [t('marketing_automation.v08.growth.rationale', 'Evidence'), ": ", rationale(signal)] }), impact ? _jsxs("p", { className: "text-sm text-muted-foreground", children: [t('marketing_automation.v08.growth.impact', 'Estimated impact'), ": ", impact] }) : null, _jsx("p", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.v08.growth.hitlNotice', 'Plans create drafts only. A person must publish or send.') }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [signal.status === 'open' ? (_jsx(Button, { onClick: () => { void act(signal.id, 'create_drafts'); }, children: t('marketing_automation.v08.growth.createDrafts', 'Save as draft') })) : null, reviewUrl ? (_jsx(Button, { variant: "outline", asChild: true, children: _jsx(Link, { href: reviewUrl, children: t('marketing_automation.v08.growth.reviewDraft', 'Review draft') }) })) : null, signal.status === 'open' ? (_jsxs(_Fragment, { children: [_jsx(Button, { variant: "outline", onClick: () => { void act(signal.id, 'snooze'); }, children: t('marketing_automation.v08.growth.snooze', 'Snooze 14 days') }), _jsx(Button, { variant: "outline", onClick: () => { void act(signal.id, 'dismiss'); }, children: t('marketing_automation.v08.growth.dismiss', 'Dismiss') })] })) : null] })] }, signal.id));
                    }) }))] }) }));
}
