'use client';
import * as React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
const STORAGE_KEY = 'marketing_automation.brandContext';
export type BrandOption = {
    salesChannelId: string;
    name: string;
};
export function readBrandContext(): string {
    if (typeof window === 'undefined')
        return '';
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
}
export function brandApiSuffix(prefix: '?' | '&' = '?'): string {
    const channel = readBrandContext();
    if (!channel)
        return '';
    return `${prefix}salesChannelId=${encodeURIComponent(channel)}`;
}
export function BrandSwitcher({ onChange }: {
    onChange?: (value: string) => void;
}) {
    const t = useT();
    const [visible, setVisible] = React.useState(false);
    const [channels, setChannels] = React.useState<BrandOption[]>([]);
    const [value, setValue] = React.useState('');
    React.useEffect(() => {
        setValue(readBrandContext());
        void apiCall<{
            switcherVisible?: boolean;
            channels?: BrandOption[];
        }>('/api/marketing_automation/brands').then((result) => {
            if (!result.ok || !result.result)
                return;
            setChannels(result.result.channels ?? []);
            setVisible(result.result.switcherVisible === true);
        });
    }, []);
    if (!visible)
        return null;
    return (<div className="mb-3 flex items-center gap-2">
      <Label htmlFor="ma-brand-switcher">{t('marketing_automation.brands.switcher.label', 'Brand')}</Label>
      <Select value={value || 'all'} onValueChange={(next) => {
            const stored = next === 'all' ? '' : next;
            setValue(stored);
            window.localStorage.setItem(STORAGE_KEY, stored);
            onChange?.(stored);
        }}>
        <SelectTrigger id="ma-brand-switcher" className="w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t('marketing_automation.brands.switcher.all_brands', 'All brands')}</SelectItem>
          {channels.map((channel) => (<SelectItem key={channel.salesChannelId} value={channel.salesChannelId}>{channel.name}</SelectItem>))}
          <SelectItem value="__unassigned__">{t('marketing_automation.brands.switcher.unassigned_bucket', 'Default / Unassigned')}</SelectItem>
        </SelectContent>
      </Select>
    </div>);
}
