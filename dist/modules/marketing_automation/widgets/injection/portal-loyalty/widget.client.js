"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export default function PortalLoyaltyWidget() {
    const t = useT();
    const [data, setData] = React.useState(null);
    const [code, setCode] = React.useState(null);
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/portal/loyalty').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!data)
        return null;
    const currency = data.config.currencyNames.en ?? t('marketing_automation.v08.portal.points', 'Points');
    return (_jsx(PortalCard, { children: _jsxs("div", { className: "space-y-3 p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v08.portal.loyalty.title', 'My points, VIP tier and referrals') }), _jsxs("p", { children: [data.account.availablePoints, " ", currency, " \u00B7 ", data.account.tierKey] }), _jsx(Progress, { value: data.progress }), data.account.availablePoints === 0 ? (_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.v08.portal.loyalty.empty', 'Place an order or invite a friend to earn the first points.') })) : null, _jsx("div", { className: "space-y-2", children: data.rewards.map((reward) => (_jsxs("div", { className: "flex items-center justify-between gap-2 rounded-md border p-2.5 text-sm", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("div", { children: reward.name }), _jsxs("div", { children: [reward.pointsCost, " ", currency] })] }), _jsx(Button, { size: "sm", className: "shrink-0", disabled: data.account.availablePoints < reward.pointsCost, onClick: () => {
                                    void apiCall('/api/marketing_automation/portal/loyalty/redeem', {
                                        method: 'POST',
                                        headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ rewardId: reward.id }),
                                    }).then((result) => {
                                        if (result.ok && result.result) {
                                            setCode(result.result.code);
                                            load();
                                        }
                                    });
                                }, children: t('marketing_automation.v08.portal.loyalty.redeem', 'Redeem code') })] }, reward.id))) }), code ? _jsxs("p", { children: [t('marketing_automation.v08.portal.loyalty.code', 'Your code'), ": ", code] }) : null, data.referralCode ? _jsxs("p", { children: [t('marketing_automation.v08.portal.loyalty.referral', 'Referral code'), ": ", data.referralCode] }) : null] }) }));
}
