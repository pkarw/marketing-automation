'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
const STORAGE_KEY = 'marketing_automation.brandContext';
export function readBrandContext() {
    if (typeof window === 'undefined')
        return '';
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
}
export function brandApiSuffix(prefix = '?') {
    const channel = readBrandContext();
    if (!channel)
        return '';
    return `${prefix}salesChannelId=${encodeURIComponent(channel)}`;
}
export function BrandSwitcher({ onChange }) {
    const t = useT();
    const [visible, setVisible] = React.useState(false);
    const [channels, setChannels] = React.useState([]);
    const [value, setValue] = React.useState('');
    React.useEffect(() => {
        setValue(readBrandContext());
        void apiCall('/api/marketing_automation/brands').then((result) => {
            if (!result.ok || !result.result)
                return;
            setChannels(result.result.channels ?? []);
            setVisible(result.result.switcherVisible === true);
        });
    }, []);
    if (!visible)
        return null;
    return (_jsxs("div", { className: "mb-3 flex items-center gap-2", children: [_jsx(Label, { htmlFor: "ma-brand-switcher", children: t('marketing_automation.brands.switcher.label', 'Brand') }), _jsxs(Select, { value: value || 'all', onValueChange: (next) => {
                    const stored = next === 'all' ? '' : next;
                    setValue(stored);
                    window.localStorage.setItem(STORAGE_KEY, stored);
                    onChange?.(stored);
                }, children: [_jsx(SelectTrigger, { id: "ma-brand-switcher", className: "w-64", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "all", children: t('marketing_automation.brands.switcher.all_brands', 'All brands') }), channels.map((channel) => (_jsx(SelectItem, { value: channel.salesChannelId, children: channel.name }, channel.salesChannelId))), _jsx(SelectItem, { value: "__unassigned__", children: t('marketing_automation.brands.switcher.unassigned_bucket', 'Default / Unassigned') })] })] })] }));
}
