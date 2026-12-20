'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Slider } from "@open-mercato/ui/primitives/slider";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { DatePicker } from "@open-mercato/ui/primitives/date-picker";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, CONTENT_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
function formatWhen(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function PortalMessagesPage() {
    const t = useT();
    const runMutation = useMarketingMutation('portal-messages');
    const [tab, setTab] = React.useState('editor');
    const [items, setItems] = React.useState(null);
    const [format, setFormat] = React.useState('banner');
    const [slot, setSlot] = React.useState('portal:dashboard:before');
    const [title, setTitle] = React.useState('');
    const [body, setBody] = React.useState('');
    const [viewport, setViewport] = React.useState('desktop');
    const [freqDay, setFreqDay] = React.useState('1');
    const [hideAfterCta, setHideAfterCta] = React.useState(true);
    const [startsAt, setStartsAt] = React.useState(null);
    const [cooldown, setCooldown] = React.useState(14);
    const [pushHealth, setPushHealth] = React.useState(null);
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/portal-messages').then((result) => {
            if (result.ok)
                setItems(result.result?.items ?? []);
        });
        void apiCall('/api/marketing_automation/channels/web-push').then((result) => {
            if (result.ok)
                setPushHealth(result.result ?? null);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!items)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: CONTENT_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: CONTENT_TABS }), _jsxs("div", { className: "mb-4", "data-tour": "marketing-portal-messages-header", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.portalMessages.title', 'In-app messages and Web Push') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.portalMessages.subtitle', 'Banners, slide-ins and modals on customer portal slots, plus the Web Push opt-in prompt.') })] }), _jsxs(Tabs, { value: tab, onValueChange: setTab, children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "editor", children: t('marketing_automation.portalMessages.tab.editor', 'In-app editor') }), _jsx(TabsTrigger, { value: "push", children: t('marketing_automation.portalMessages.tab.push', 'Web Push prompt') })] }), _jsxs(TabsContent, { value: "editor", children: [_jsxs("div", { className: "grid grid-cols-1 gap-4 xl:grid-cols-2", children: [_jsxs("div", { className: "space-y-3 rounded-lg border p-4", children: [_jsxs(SegmentedControl, { value: format, onValueChange: (value) => setFormat(value), children: [_jsx(SegmentedControlItem, { value: "banner", children: t('marketing_automation.portalMessages.format.banner', 'Top banner') }), _jsx(SegmentedControlItem, { value: "slide_in", children: t('marketing_automation.portalMessages.format.slide_in', 'Slide-in') }), _jsx(SegmentedControlItem, { value: "modal", children: t('marketing_automation.portalMessages.format.modal', 'Modal') })] }), _jsx(Label, { children: t('marketing_automation.portalMessages.slot', 'Portal slot') }), _jsxs(Select, { value: slot, onValueChange: setSlot, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "portal:home:before", children: t('marketing_automation.portalMessages.slot.home', 'Home page') }), _jsx(SelectItem, { value: "portal:dashboard:before", children: t('marketing_automation.portalMessages.slot.dashboardBefore', 'Before dashboard') }), _jsx(SelectItem, { value: "portal:dashboard:after", children: t('marketing_automation.portalMessages.slot.dashboardAfter', 'After dashboard') }), _jsx(SelectItem, { value: "portal:dashboard:sections", children: t('marketing_automation.portalMessages.slot.sections', 'Dashboard section') })] })] }), _jsx(Label, { children: t('marketing_automation.portalMessages.headline', 'Headline') }), _jsx(Input, { value: title, onChange: (event) => setTitle(event.target.value) }), _jsx(Label, { children: t('marketing_automation.portalMessages.body', 'Body') }), _jsx(Textarea, { value: body, onChange: (event) => setBody(event.target.value) }), _jsx(Label, { children: t('marketing_automation.portalMessages.freqDay', 'Max per day') }), _jsxs(Select, { value: freqDay, onValueChange: setFreqDay, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "1", children: t('marketing_automation.portalMessages.once', 'Once') }), _jsx(SelectItem, { value: "3", children: t('marketing_automation.portalMessages.thrice', 'Three times') })] })] }), _jsxs("label", { className: "flex items-center justify-between text-sm", children: [t('marketing_automation.portalMessages.hideAfterCta', 'Hide after CTA click'), _jsx(Switch, { checked: hideAfterCta, onCheckedChange: setHideAfterCta })] }), _jsx(Label, { children: t('marketing_automation.portalMessages.startsAt', 'Starts') }), _jsx(DatePicker, { value: startsAt, onChange: setStartsAt, withTime: true }), _jsx(Button, { onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/portal-messages/save', {
                                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                                        body: JSON.stringify({ title: title || t('marketing_automation.portalMessages.sampleTitle', 'A note for you'), body: body || t('marketing_automation.portalMessages.sampleBody', 'Your Brand Kit message is ready.'), format, slot, frequencyDay: Number(freqDay), hideAfterCta, startsAt: startsAt ? startsAt.toISOString() : null }),
                                                    })).then(load), children: t('marketing_automation.portalMessages.save', 'Save draft message') })] }), _jsxs("div", { className: "rounded-lg border p-4", children: [_jsxs(SegmentedControl, { value: viewport, onValueChange: setViewport, children: [_jsx(SegmentedControlItem, { value: "desktop", children: t('marketing_automation.portalMessages.desktop', 'Desktop') }), _jsx(SegmentedControlItem, { value: "mobile", children: t('marketing_automation.portalMessages.mobile', 'Mobile') })] }), _jsxs("div", { className: `mt-3 rounded-md border p-4 ${viewport === 'mobile' ? 'max-w-sm' : ''}`, children: [_jsx(Badge, { className: "max-w-full whitespace-normal", children: slot }), _jsx("div", { className: "mt-2 font-medium", children: title || t('marketing_automation.portalMessages.sampleTitle', 'A note for you') }), _jsx("p", { className: "text-sm text-muted-foreground", children: body || t('marketing_automation.portalMessages.sampleBody', 'Your Brand Kit message is ready.') })] })] })] }), _jsx("div", { className: "mt-4 space-y-2", children: items.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.portalMessages.empty', 'No in-app messages yet'), description: t('marketing_automation.portalMessages.emptyBody', 'Create a banner, slide-in or modal for the customer portal.') }) : items.map((item) => (_jsxs("div", { className: "rounded-md border p-3 text-sm", children: [_jsx("div", { className: "font-medium", children: item.title }), _jsxs("p", { className: "text-xs text-muted-foreground", children: [item.format, " \u00B7 ", item.slot, " \u00B7 ", formatWhen(item.createdAt)] })] }, item.id))) })] }), _jsxs(TabsContent, { value: "push", children: [_jsx("div", { className: "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4", children: [
                                        [t('marketing_automation.webPush.kpi.active', 'Active subscriptions'), pushHealth?.kpis?.active ?? 0],
                                        [t('marketing_automation.webPush.kpi.optIn', 'Opt-in rate'), `${pushHealth?.kpis?.optInRate ?? 0}%`],
                                        [t('marketing_automation.webPush.kpi.delivery', 'Push delivery 7d'), `${pushHealth?.kpis?.deliverability7d ?? 0}%`],
                                        [t('marketing_automation.webPush.kpi.pruned', '410 Gone pruned 30d'), pushHealth?.kpis?.pruned410 ?? 0],
                                    ].map(([label, value]) => (_jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: label }), _jsx("div", { className: "text-2xl font-semibold tabular-nums", children: value })] }, String(label)))) }), _jsxs("div", { className: "mt-4 max-w-xl space-y-3 rounded-lg border p-4", children: [_jsx(Label, { children: t('marketing_automation.webPush.cooldown', 'Cooldown after dismiss') }), _jsx(Slider, { value: [cooldown], min: 7, max: 90, onValueChange: (value) => setCooldown(value[0] ?? 14) }), _jsxs("p", { className: "text-sm text-muted-foreground", children: [cooldown, " ", t('marketing_automation.webPush.days', 'days')] })] })] })] })] }) }));
}
