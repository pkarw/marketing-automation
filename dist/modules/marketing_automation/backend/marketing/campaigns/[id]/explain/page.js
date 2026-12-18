'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { useParams } from "next/navigation";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { campaignTabs, MarketingSubNav } from "../../../../../components/MarketingSubNav.js";
import { CustomerPicker } from "../../../../../components/CustomerPicker.js";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../../../components/useMarketingMutation.js";
export default function ExplainPage() {
    const t = useT();
    const params = useParams();
    const campaignId = params?.id ?? '';
    const [customerId, setCustomerId] = React.useState('');
    const [gates, setGates] = React.useState([]);
    useMarketingMutation('explain', campaignId);
    const run = async () => {
        const result = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/explain`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ subjectEntityId: customerId }),
        });
        if (result.ok)
            setGates(result.result?.gates ?? []);
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: campaignTabs(campaignId) }), _jsxs("div", { className: "mb-3 flex items-center gap-2", children: [_jsx(CustomerPicker, { value: customerId, onChange: (id) => setCustomerId(id) }), _jsx(Button, { type: "button", disabled: !customerId, onClick: () => void run(), children: t('marketing_automation.explain.run', 'Explain') })] }), _jsx("ul", { className: "space-y-2", children: gates.map((gate) => (_jsxs("li", { className: "rounded-md border border-border px-3 py-2 text-sm", children: [_jsx("span", { className: "font-medium text-foreground", children: t(`marketing_automation.explain.gate.${gate.gate}`, gate.gate) }), ' · ', t(`marketing_automation.explain.outcome.${gate.outcome}`, gate.outcome), gate.gate === 'exit' ? (_jsx("span", { className: "text-muted-foreground", children: ` · ${t('marketing_automation.explain.matchedAt', 'Matched at')} ${gate.detail?.matchedAt ?? '—'} · ${t('marketing_automation.explain.step', 'Step')} ${gate.detail?.stepId ?? '—'}` })) : null] }, gate.gate))) })] }) }));
}
