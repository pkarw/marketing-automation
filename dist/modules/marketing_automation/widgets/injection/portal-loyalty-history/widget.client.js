"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export default function PortalLoyaltyHistoryWidget() {
    const t = useT();
    const [data, setData] = React.useState(null);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/portal/loyalty').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    if (!data)
        return null;
    return (_jsx("div", { className: "mt-4", children: _jsx(PortalCard, { children: _jsxs("div", { className: "space-y-3 p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v08.portal.history.title', 'Points history and coupons') }), _jsx("ul", { className: "text-sm", children: data.redemptions.map((row) => (_jsxs("li", { children: [row.couponCode ?? '—', " \u00B7 ", row.status] }, row.id))) }), _jsx("ul", { className: "text-sm", children: data.ledger.map((row) => (_jsxs("li", { children: [row.createdAt.slice(0, 10), " \u00B7 ", row.kind, " \u00B7 ", row.delta] }, row.id))) })] }) }) }));
}
