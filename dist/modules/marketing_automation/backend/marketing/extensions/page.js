'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tabs, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle } from "@open-mercato/ui/primitives/drawer";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
const SAMPLE = `import { registerMarketingStep } from '@piotrkarwatka/marketing-automation/sdk'

registerMarketingStep({
  type: 'custom:booking:postcard',
  labelKey: 'booking.step.postcard',
  paramsSchema,
  uiFields: [],
  async execute() { return { status: 'done' } },
})`;
export default function ExtensionsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('extensions');
    const [data, setData] = React.useState(null);
    const [filter, setFilter] = React.useState('all');
    const [usage, setUsage] = React.useState(null);
    const [health, setHealth] = React.useState(null);
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/extensions').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!data)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(Skeleton, { className: "h-32 w-full" })] }) });
    const items = data.items.filter((item) => filter === 'all' || item.kind === filter);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsxs("div", { className: "mb-4 flex items-center justify-between gap-2", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.developers.title', 'Extensions and API (SDK v1.0)') }), _jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: "/backend/marketing/developers", children: t('marketing_automation.developers.tab.playground', 'Webhook catalog and playground') }) }), _jsx(Button, { variant: "outline", asChild: true, children: _jsx("a", { href: "https://github.com/pkarw/marketing-automation", children: t('marketing_automation.v10.extensions.docs', 'SDK documentation') }) })] }), _jsx("div", { className: "mb-4 grid gap-3 md:grid-cols-4", children: [
                        ['steps', t('marketing_automation.v10.extensions.steps', 'Journey steps')],
                        ['blocks', t('marketing_automation.v10.extensions.blocks', 'Email Studio blocks')],
                        ['channels', t('marketing_automation.v10.extensions.channels', 'Sending channels')],
                        ['segments', t('marketing_automation.v10.extensions.segments', 'Segment sources')],
                    ].map(([key, label]) => (_jsxs("div", { className: "rounded-lg border border-border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: label }), _jsx("div", { className: "text-2xl font-semibold", children: data.counts[key] ?? 0 })] }, key))) }), _jsx(Tabs, { value: filter, onValueChange: setFilter, children: _jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "all", children: t('marketing_automation.v10.extensions.all', 'All') }), _jsx(TabsTrigger, { value: "step", children: t('marketing_automation.v10.extensions.steps', 'Journey steps') }), _jsx(TabsTrigger, { value: "block", children: t('marketing_automation.v10.extensions.blocks', 'Email Studio blocks') }), _jsx(TabsTrigger, { value: "channel", children: t('marketing_automation.v10.extensions.channels', 'Sending channels') }), _jsx(TabsTrigger, { value: "segment", children: t('marketing_automation.v10.extensions.segments', 'Segment sources') })] }) }), items.length === 0 ? (_jsxs("div", { className: "mt-4 space-y-3", children: [_jsx(EmptyState, { title: t('marketing_automation.v10.extensions.emptyTitle', 'Extend Marketing Automation with your own steps, blocks and channels'), description: t('marketing_automation.v10.extensions.emptyBody', 'Register plugins from any Open Mercato module with the public SDK. Extensions load safely when the application starts.') }), _jsx("pre", { className: "overflow-auto rounded-md bg-muted p-3 text-xs", children: SAMPLE }), _jsx(Button, { variant: "outline", onClick: () => { void navigator.clipboard.writeText(SAMPLE); flash(t('marketing_automation.v10.copied', 'Copied to clipboard'), 'success'); }, children: t('marketing_automation.v10.extensions.copySample', 'Copy example') })] })) : (_jsx("div", { className: "mt-4 space-y-3", children: items.map((item) => (_jsxs("div", { className: "min-w-0 rounded-lg border border-border p-4", children: [_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2", children: [_jsxs("div", { children: [_jsx("div", { className: "font-medium", children: item.label }), _jsxs("div", { className: "text-xs text-muted-foreground", children: [item.packageName, " \u00B7 ", item.version] })] }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Badge, { children: kindLabel(t, item.kind) }), _jsx(StatusBadge, { variant: item.status === 'active' ? 'success' : item.status === 'invalid' ? 'error' : 'warning', children: statusLabel(t, item.status) }), _jsx(Switch, { checked: item.status !== 'disabled', onCheckedChange: (enabled) => {
                                                    void runMutation(() => apiCall('/api/marketing_automation/extensions', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ extensionId: item.id, enabled }) })).then(load);
                                                } })] })] }), item.sanitizer ? _jsx("p", { className: "mt-2 text-sm", children: t('marketing_automation.v10.extensions.sanitizer', 'HTML sanitizer active') }) : null, item.rateLimitPerSec ? _jsxs("p", { className: "text-sm", children: [t('marketing_automation.v10.extensions.rate', 'Declared rate limit'), ": ", item.rateLimitPerSec, "/s"] }) : null, item.kind === 'segment' ? _jsx("p", { className: "text-sm", children: item.sqlNarrowing ? t('marketing_automation.v10.extensions.sqlYes', 'SQL candidate narrowing supported') : t('marketing_automation.v10.extensions.sqlNo', 'Evaluated in memory') }) : null, item.errors.length > 0 ? _jsx("p", { className: "text-sm text-destructive", children: item.errors.join(' · ') }) : null, _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [_jsxs(Button, { size: "sm", variant: "outline", onClick: () => setUsage(item), children: [t('marketing_automation.v10.extensions.usedIn', 'Used in'), " ", item.usage.campaigns.length, " \u00B7 ", item.usage.templates.length] }), item.kind === 'channel' ? (_jsx(Button, { size: "sm", variant: "outline", onClick: () => {
                                            void runMutation(() => apiCall('/api/marketing_automation/extensions/health', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ extensionId: item.id }) })).then((result) => {
                                                setHealth(`${result.result?.ok ? t('marketing_automation.v10.healthOk', 'Healthy') : t('marketing_automation.v10.healthFail', 'Check failed')} · ${result.result?.durationMs ?? 0} ms`);
                                            });
                                        }, children: t('marketing_automation.v10.extensions.health', 'Run health check') })) : null] })] }, item.id))) })), health ? _jsx("p", { className: "mt-3 text-sm", children: health }) : null, _jsx(Drawer, { open: Boolean(usage), onOpenChange: (open) => {
                        if (!open)
                            setUsage(null);
                    }, children: _jsxs(DrawerContent, { children: [_jsx(DrawerHeader, { children: _jsx(DrawerTitle, { children: t('marketing_automation.v10.extensions.usageTitle', 'Where this extension is used') }) }), _jsxs(DrawerBody, { children: [(usage?.usage.campaigns ?? []).map((name) => _jsx("div", { children: name }, name)), (usage?.usage.templates ?? []).map((name) => _jsx("div", { children: name }, name)), (usage?.usage.campaigns.length ?? 0) + (usage?.usage.templates.length ?? 0) === 0 ? _jsx(EmptyState, { title: t('marketing_automation.v10.extensions.unused', 'Not used in any campaign or template yet.') }) : null] })] }) })] }) }));
}
function kindLabel(t, kind) {
    if (kind === 'step')
        return t('marketing_automation.v10.extensions.kind.step', 'Journey step');
    if (kind === 'block')
        return t('marketing_automation.v10.extensions.kind.block', 'Email block');
    if (kind === 'channel')
        return t('marketing_automation.v10.extensions.kind.channel', 'Sending channel');
    return t('marketing_automation.v10.extensions.kind.segment', 'Segment source');
}
function statusLabel(t, status) {
    if (status === 'active')
        return t('marketing_automation.v10.extensions.active', 'Active');
    if (status === 'invalid')
        return t('marketing_automation.v10.extensions.invalid', 'Schema validation error');
    if (status === 'disabled')
        return t('marketing_automation.v10.extensions.disabled', 'Disabled');
    return t('marketing_automation.v10.extensions.missing', 'Missing extension');
}
