"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function LoyaltyPage() {
    const t = useT();
    const runMutation = useMarketingMutation('loyalty');
    const [data, setData] = React.useState(null);
    const [tab, setTab] = React.useState('points');
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/loyalty/config');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    if (!data)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const save = async (patch) => {
        await runMutation(() => apiCall('/api/marketing_automation/loyalty/config', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
        }));
        await load();
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: ACQUISITION_TABS }), _jsxs("div", { className: "mb-4 flex flex-wrap items-center gap-2", children: [_jsx(StatusBadge, { variant: data.config.status === 'active' ? 'success' : 'neutral', children: data.config.status }), _jsx(Button, { variant: "outline", onClick: () => { void save({ status: data.config.status === 'active' ? 'paused' : 'active' }); }, children: data.config.status === 'active' ? t('marketing_automation.v08.loyalty.pause', 'Pause program') : t('marketing_automation.v08.loyalty.activate', 'Activate program') })] }), _jsxs("div", { className: "mb-4 flex gap-2", children: [_jsx(Button, { variant: tab === 'points' ? 'default' : 'outline', onClick: () => setTab('points'), children: t('marketing_automation.v08.loyalty.tabs.points', 'Points and rewards') }), _jsx(Button, { variant: tab === 'tiers' ? 'default' : 'outline', onClick: () => setTab('tiers'), children: t('marketing_automation.v08.loyalty.tabs.tiers', 'VIP tiers') }), _jsx(Button, { variant: tab === 'referrals' ? 'default' : 'outline', onClick: () => setTab('referrals'), children: t('marketing_automation.v08.loyalty.tabs.referrals', 'Referrals 2.0') })] }), tab === 'points' ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.loyalty.currency', 'Points currency name') }), _jsx(Input, { value: data.config.currencyNames.en ?? '', onChange: (event) => setData({ ...data, config: { ...data.config, currencyNames: { ...data.config.currencyNames, en: event.target.value } } }) }), _jsx(Button, { onClick: () => { void save({ currencyNames: data.config.currencyNames }); }, children: t('marketing_automation.action.save', 'Save') }), data.rewards.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.v08.loyalty.noRewards', 'No coupon rewards yet.') }) : (_jsx("ul", { children: data.rewards.map((reward) => _jsxs("li", { children: [reward.name, " \u2014 ", reward.pointsCost] }, reward.id)) }))] })) : null, tab === 'tiers' ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v08.loyalty.gracePeriod', 'Grace period before downgrade (days)') }), _jsx(Input, { type: "number", value: data.config.gracePeriodDays, onChange: (event) => setData({ ...data, config: { ...data.config, gracePeriodDays: Number(event.target.value) } }) }), _jsx(SwitchField, { label: t('marketing_automation.v08.loyalty.protectManual', 'Protect manually assigned VIP tiers'), checked: data.config.protectManualTiers, onCheckedChange: (checked) => setData({ ...data, config: { ...data.config, protectManualTiers: checked === true } }) }), _jsx(Button, { onClick: () => { void save({ gracePeriodDays: data.config.gracePeriodDays, protectManualTiers: data.config.protectManualTiers }); }, children: t('marketing_automation.action.save', 'Save') }), _jsx("div", { className: "grid gap-3 md:grid-cols-3", children: data.tiers.map((tier) => (_jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "font-medium", children: tier.name }), _jsxs("div", { className: "text-sm text-muted-foreground", children: [tier.threshold, " \u00B7 x", tier.pointsMultiplier] }), _jsx("div", { className: "text-xs", children: tier.customerGroupId ? t('marketing_automation.v08.loyalty.groupBound', 'Bound to a customer group') : t('marketing_automation.v08.loyalty.groupNone', 'Default group') })] }, tier.id))) })] })) : null, tab === 'referrals' ? (_jsxs("div", { className: "space-y-3", children: [_jsx(SwitchField, { label: t('marketing_automation.v08.referral.antifraud.selfBlock', 'Block self-referrals'), checked: data.config.referralConfig.selfBlock !== false, onCheckedChange: () => undefined }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.v08.referral.hold', 'Ambassador rewards wait through the return window and reverse on cancellation.') })] })) : null] }) }));
}
