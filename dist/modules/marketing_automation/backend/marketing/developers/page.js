'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
function formatWhen(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function DevelopersPage() {
    const t = useT();
    const runMutation = useMarketingMutation('developers');
    const [tab, setTab] = React.useState('playground');
    const [group, setGroup] = React.useState('all');
    const [q, setQ] = React.useState('');
    const [catalog, setCatalog] = React.useState(null);
    const [openapi, setOpenapi] = React.useState(null);
    const [selected, setSelected] = React.useState('campaign.sent');
    const [preset, setPreset] = React.useState('vip_email');
    const [url, setUrl] = React.useState('https://example.com/hooks/marketing');
    const [maskPii, setMaskPii] = React.useState(true);
    const [result, setResult] = React.useState(null);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/developers/webhooks').then((res) => {
            if (res.ok && res.result)
                setCatalog(res.result);
        });
        void apiCall('/api/marketing_automation/developers/openapi').then((res) => {
            if (res.ok && res.result)
                setOpenapi(res.result);
        });
    }, []);
    if (!catalog)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    const events = catalog.items.filter((item) => (group === 'all' || item.group === group) && item.id.includes(q));
    const current = catalog.items.find((item) => item.id === selected) ?? catalog.items[0];
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsxs("div", { className: "mb-4", "data-tour": "marketing-developers-header", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.developers.title', 'Extensions and API (SDK v1.0)') }), _jsx(Alert, { className: "mt-2", children: _jsx(AlertDescription, { children: t('marketing_automation.developers.stable', 'API v1.0.0 Stable · SemVer guarantee') }) })] }), _jsxs(Tabs, { value: tab, onValueChange: setTab, children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "plugins", children: t('marketing_automation.developers.tab.plugins', 'Installed plugins') }), _jsx(TabsTrigger, { value: "playground", children: t('marketing_automation.developers.tab.playground', 'Webhook catalog and playground') }), _jsx(TabsTrigger, { value: "openapi", children: t('marketing_automation.developers.tab.openapi', 'OpenAPI 3.1 and SDK v1.0') })] }), _jsxs(TabsContent, { value: "plugins", children: [_jsx(EmptyState, { title: t('marketing_automation.developers.pluginsTitle', 'Built-in SDK adapters'), description: t('marketing_automation.developers.pluginsBody', 'WhatsApp, Web Push and Rich In-App ship as SDK v1.0.0 adapters. Open SDK extensions for the full plugin list.') }), _jsx(Button, { className: "mt-3", variant: "outline", asChild: true, children: _jsx("a", { href: "/backend/marketing/extensions", children: t('marketing_automation.v10.extensions.nav', 'SDK extensions') }) })] }), _jsxs(TabsContent, { value: "playground", children: [_jsxs("div", { className: "grid grid-cols-1 gap-4 xl:grid-cols-2", children: [_jsxs("div", { className: "space-y-3", children: [_jsx(Input, { value: q, onChange: (event) => setQ(event.target.value), placeholder: t('marketing_automation.developers.search', 'Search events') }), _jsxs(SegmentedControl, { value: group, onValueChange: setGroup, children: [_jsx(SegmentedControlItem, { value: "all", children: t('marketing_automation.playbooks.filter.all', 'All') }), _jsx(SegmentedControlItem, { value: "campaigns", children: t('marketing_automation.developers.group.campaigns', 'Campaigns') }), _jsx(SegmentedControlItem, { value: "consents", children: t('marketing_automation.developers.group.consents', 'Consents') }), _jsx(SegmentedControlItem, { value: "journeys", children: t('marketing_automation.developers.group.journeys', 'Journeys') }), _jsx(SegmentedControlItem, { value: "omnichannel", children: t('marketing_automation.developers.group.omnichannel', 'Omnichannel') }), _jsx(SegmentedControlItem, { value: "sla", children: t('marketing_automation.developers.group.sla', 'SLA') })] }), events.map((item) => (_jsxs("button", { type: "button", className: "flex w-full items-center justify-between rounded-md border p-2 text-left text-sm", onClick: () => { setSelected(item.id); setPreset(item.presets[0]?.id ?? ''); }, children: [_jsx("span", { children: item.id }), _jsx(Badge, { className: "max-w-full whitespace-normal", children: t('marketing_automation.developers.stableBadge', 'v1.0.0 Stable') })] }, item.id)))] }), _jsxs("div", { className: "space-y-3 rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: current?.id }), _jsx("p", { className: "text-sm text-muted-foreground", children: current ? t(`marketing_automation.developers.event.${current.id}.description`, current.description) : null }), _jsxs(Select, { value: preset, onValueChange: setPreset, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: (current?.presets ?? []).map((item) => _jsx(SelectItem, { value: item.id, children: t(`marketing_automation.developers.preset.${current.id}.${item.id}`, item.label) }, item.id)) })] }), _jsxs("label", { className: "flex items-center justify-between text-sm", children: [t('marketing_automation.developers.maskPii', 'Apply 0 PII masking'), _jsx(Switch, { checked: maskPii, onCheckedChange: setMaskPii })] }), _jsx(Input, { value: url, onChange: (event) => setUrl(event.target.value) }), _jsx("pre", { className: "overflow-auto rounded-md bg-muted p-3 text-xs", children: JSON.stringify(current?.presets.find((item) => item.id === preset)?.payload ?? {}, null, 2) }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => void apiCall('/api/marketing_automation/developers/webhooks/dry-run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: selected, presetId: preset }) }).then((res) => {
                                                                if (res.ok)
                                                                    setResult(res.result ?? null);
                                                            }), children: t('marketing_automation.developers.dryRun', 'Local HMAC preview') }), _jsx(Button, { onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/developers/webhooks/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: selected, presetId: preset, url }) })).then((res) => setResult(res.result ?? null)), children: t('marketing_automation.developers.sendTest', 'Send test webhook') })] }), result ? (_jsxs("div", { className: "text-sm", children: [_jsxs(Badge, { className: "max-w-full whitespace-normal", children: [t('marketing_automation.developers.http', 'HTTP'), " ", result.status ?? '—', " \u00B7 ", result.durationMs ?? 0, " ms"] }), _jsx("p", { className: "mt-1 text-xs text-muted-foreground", children: result.headers?.['X-OM-Marketing-Signature'] ?? '' })] })) : null] })] }), _jsx("div", { className: "mt-4 overflow-x-auto", children: (catalog.history ?? []).length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.developers.historyEmpty', 'No playground tests yet'), description: t('marketing_automation.developers.historyEmptyBody', 'Send a dry-run or a signed test to see the last ten results.') }) : (catalog.history ?? []).map((row) => (_jsxs("div", { className: "text-sm", children: [formatWhen(row.at), " \u00B7 ", row.eventId, " \u00B7 ", row.status, " \u00B7 ", row.durationMs, " ms"] }, `${row.at}-${row.eventId}`))) })] }), _jsxs(TabsContent, { value: "openapi", children: [_jsx(Accordion, { type: "single", collapsible: true, children: Object.keys(openapi?.paths ?? {}).map((path) => (_jsxs(AccordionItem, { value: path, children: [_jsx(AccordionTrigger, { children: path }), _jsxs(AccordionContent, { children: [_jsx(Badge, { className: "max-w-full whitespace-normal", children: t('marketing_automation.developers.stableBadge', 'v1.0.0 Stable') }), _jsx("p", { className: "mt-2 text-sm text-muted-foreground", children: t('marketing_automation.developers.openapiHint', 'Parameters and responses come from the frozen OpenAPI 3.1 contract.') })] })] }, path))) }), _jsx("p", { className: "mt-4 text-sm", children: t('marketing_automation.developers.noDeprecations', 'No deprecated endpoints in the v1.0.x series.') })] })] })] }) }));
}
