'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { analyzeSms, toGsm7 } from "../../../lib/engine/sms-segments.js";
import { substitutePreviewSamples } from "../../../lib/email/preview-samples.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function ChannelsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('channels');
    const [channel, setChannel] = React.useState(null);
    const [body, setBody] = React.useState('Hello {{customer.firstName}}');
    const preview = substitutePreviewSamples(body);
    const stats = analyzeSms(preview);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/channels').then((result) => {
            if (result.ok && result.result)
                setChannel(result.result);
        });
    }, []);
    if (!channel)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(MarketingSubNav, { items: SETTINGS_TABS }) }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx("h1", { className: "mb-3 text-lg font-semibold", children: t('marketing_automation.channels.title', 'SMS channel') }), _jsx("div", { className: "mb-4 flex items-center gap-2", children: _jsx(StatusBadge, { variant: channel.connected ? 'success' : 'warning', children: channel.connected ? t('marketing_automation.channels.connected', 'Connected') : t('marketing_automation.channels.disconnected', 'Not connected') }) }), _jsxs("div", { className: "grid gap-4 md:grid-cols-2", children: [_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.channels.provider', 'Provider') }), _jsxs(SegmentedControl, { value: channel.provider, onValueChange: (provider) => setChannel({ ...channel, provider: provider }), children: [_jsx(SegmentedControlItem, { value: "twilio", children: "Twilio" }), _jsx(SegmentedControlItem, { value: "vonage", children: "Vonage" }), _jsx(SegmentedControlItem, { value: "custom", children: t('marketing_automation.channels.custom', 'Custom') })] }), _jsx(Label, { children: t('marketing_automation.channels.senderId', 'Sender ID') }), _jsx(Input, { value: channel.senderId, onChange: (event) => setChannel({ ...channel, senderId: event.target.value }) }), _jsx(SwitchField, { label: t('marketing_automation.channels.quietHours', 'Quiet hours'), checked: channel.quietHoursEnabled, onCheckedChange: (checked) => setChannel({ ...channel, quietHoursEnabled: checked === true }) }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx(Input, { value: channel.quietStart, onChange: (event) => setChannel({ ...channel, quietStart: event.target.value }) }), _jsx(Input, { value: channel.quietEnd, onChange: (event) => setChannel({ ...channel, quietEnd: event.target.value }) })] }), _jsx(Button, { onClick: () => { void runMutation(() => apiCallOrThrow('/api/marketing_automation/channels', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(channel) })); }, children: t('marketing_automation.channels.save', 'Save') }), _jsx(Textarea, { value: body, onChange: (event) => setBody(event.target.value) }), _jsxs("p", { className: "text-sm", children: [stats.encoding, " \u00B7 ", stats.length, "/", stats.perSegment, " \u00B7 ", stats.segments] }), _jsx(Button, { type: "button", variant: "outline", onClick: () => setBody(toGsm7(body)), children: t('marketing_automation.channels.toGsm7', 'Convert to GSM-7') }), _jsx(Button, { type: "button", variant: "outline", onClick: () => { void apiCall('/api/marketing_automation/channels', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: body }) }); }, children: t('marketing_automation.channels.testSend', 'Test send') })] }), _jsx("div", { className: "rounded-3xl border p-4", children: _jsx("div", { className: "ml-auto max-w-[80%] rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground", children: preview }) })] })] }) }));
}
