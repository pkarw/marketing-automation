'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export function RevenueWaterfallCard() {
    const t = useT();
    const [data, setData] = React.useState(null);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/revenue/waterfall').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    if (!data?.available)
        return null;
    return (_jsx(TooltipProvider, { children: _jsxs("div", { className: "mt-4 rounded-lg border border-border p-4", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.revenue.waterfall.title', 'True Net Paid Revenue') }), _jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx(Badge, { children: t('marketing_automation.revenue.waterfall.fx', 'Historical FX from order date') }) }), _jsx(TooltipContent, { children: t('marketing_automation.revenue.waterfall.fxHelp', 'Converted at the order-date rate and reduced by partial returns and posted credit memos.') })] })] }), _jsxs("div", { className: "space-y-1 text-sm", children: [_jsxs("div", { children: [t('marketing_automation.revenue.waterfall.gross', 'Gross paid'), ": ", data.gross.toFixed(2), " ", data.baseCurrency] }), _jsxs("div", { children: [t('marketing_automation.revenue.waterfall.cancelled', 'Cancellations'), ": -", data.cancelled.toFixed(2)] }), _jsxs("div", { children: [t('marketing_automation.revenue.waterfall.returns', 'Returns'), ": -", data.returns.toFixed(2)] }), _jsxs("div", { children: [t('marketing_automation.revenue.waterfall.memos', 'Posted credit memos'), ": -", data.creditMemos.toFixed(2)] }), _jsxs("div", { className: "font-semibold", children: [t('marketing_automation.revenue.waterfall.net', 'True net paid'), ": ", data.netPaid.toFixed(2), " ", data.baseCurrency] })] }), _jsx(Alert, { className: "mt-3", children: _jsxs(AlertDescription, { children: [t('marketing_automation.revenue.waterfall.noDouble', 'Returns and credit memos are not subtracted twice. Draft and void memos are ignored.'), data.fxEstimatedCount > 0 ? ` ${t('marketing_automation.revenue.waterfall.estimated', '{count} orders used an estimated FX rate.').replace('{count}', String(data.fxEstimatedCount))}` : ''] }) })] }) }));
}
