'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { analyzeSms, toGsm7 } from "../../../lib/engine/sms-segments.js";
export default function ChannelsPage() {
    const t = useT();
    const [body, setBody] = React.useState('Czesc {{customer.firstName}}');
    const stats = analyzeSms(body);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx("h1", { className: "mb-3 text-lg font-semibold", children: t('marketing_automation.channels.title', 'SMS channel') }), _jsxs("div", { className: "grid gap-4 md:grid-cols-2", children: [_jsxs("div", { className: "space-y-2", children: [_jsx(Textarea, { value: body, onChange: (event) => setBody(event.target.value) }), _jsxs("p", { className: "text-sm", children: [stats.encoding, " \u00B7 ", stats.length, " \u00B7 ", stats.segments] }), _jsx(Button, { type: "button", variant: "outline", onClick: () => setBody(toGsm7(body)), children: t('marketing_automation.channels.toGsm7', 'Convert to GSM-7') })] }), _jsx("div", { className: "rounded-3xl border p-4", children: _jsx("p", { className: "text-sm", children: body }) })] })] }) }));
}
