'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { PortalCard } from "@open-mercato/ui/portal/components/PortalCard";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export default function PortalPreferencesWidget() {
    const t = useT();
    const [email, setEmail] = React.useState(true);
    const [sms, setSms] = React.useState(false);
    const [portal, setPortal] = React.useState(true);
    const [locale, setLocale] = React.useState('pl');
    const [snoozedUntil, setSnoozedUntil] = React.useState(null);
    const [brands, setBrands] = React.useState([]);
    const [saving, setSaving] = React.useState(false);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/portal/preferences').then((result) => {
            if (!result.ok || !result.result)
                return;
            setEmail(result.result.consent !== 'unsubscribed');
            setPortal(result.result.portal?.consentPortal !== 'unsubscribed');
            setSnoozedUntil(result.result.portal?.snoozedUntil ?? null);
            if (result.result.portal?.preferredLocale)
                setLocale(result.result.portal.preferredLocale);
            setBrands(result.result.brands ?? []);
        });
    }, []);
    const save = (patch) => {
        if (saving)
            return;
        setSaving(true);
        void apiCall('/api/marketing_automation/portal/preferences', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
        }).then((result) => {
            if (result.ok)
                flash(t('marketing_automation.portal.preferences.saved', 'Your communication preferences were saved'), 'success');
            else if (result.status === 409)
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
        }).finally(() => {
            setSaving(false);
        });
    };
    return (_jsx("div", { className: "mt-6 w-full", children: _jsxs(PortalCard, { children: [_jsx("h2", { className: "text-lg font-semibold", children: t('marketing_automation.portal.preferences.title', 'Communication preferences and consent') }), _jsxs("div", { className: "mt-3 space-y-3", children: [_jsx(SwitchField, { checked: email, onCheckedChange: (checked) => setEmail(checked === true), label: t('marketing_automation.portal.preferences.email', 'Marketing email') }), _jsx(SwitchField, { checked: sms, onCheckedChange: (checked) => setSms(checked === true), label: t('marketing_automation.portal.preferences.sms', 'SMS') }), _jsx(SwitchField, { checked: portal, onCheckedChange: (checked) => setPortal(checked === true), label: t('marketing_automation.portal.preferences.portal', 'Customer portal notifications') }), _jsxs(Select, { value: locale, onValueChange: setLocale, children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.portal.preferences.locale', 'Preferred language'), children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: ['en', 'pl', 'de', 'es', 'ko'].map((item) => _jsx(SelectItem, { value: item, children: item }, item)) })] }), snoozedUntil ? (_jsxs("div", { className: "rounded-md border border-border p-3 text-sm", children: [t('marketing_automation.portal.preferences.snoozedUntil', 'Marketing is paused until'), " ", snoozedUntil.slice(0, 10), _jsx(Button, { type: "button", variant: "outline", size: "sm", className: "ml-2", onClick: () => { setSnoozedUntil(null); save({ snoozeDays: 0 }); }, children: t('marketing_automation.portal.preferences.resume', 'Resume earlier') })] })) : (_jsx(Button, { type: "button", variant: "outline", onClick: () => { save({ snoozeDays: 30 }); setSnoozedUntil(new Date(Date.now() + 30 * 86400000).toISOString()); }, children: t('marketing_automation.portal.preferences.snooze30d', 'Snooze for 30 days') })), brands.length > 1 ? (_jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsx("p", { className: "text-sm font-medium", children: t('marketing_automation.brands.consents.title', 'Brand consents') }), brands.map((brand) => (_jsx(SwitchField, { checked: email, onCheckedChange: (checked) => save({ salesChannelId: brand.salesChannelId, consentEmail: checked === true }), label: brand.name }, brand.salesChannelId))), _jsx(Button, { type: "button", variant: "outline", onClick: () => save({ unsubscribeAllBrands: true, consentEmail: false }), children: t('marketing_automation.brands.consents.unsubscribe_all', 'Unsubscribe from all brands') })] })) : null, _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.portal.preferences.transactional', 'Order confirmations, invoices and returns are always sent.') }), _jsx(Button, { type: "button", disabled: saving, onClick: () => save({ consentEmail: email, consentSms: sms, consentPortal: portal, preferredLocale: locale }), children: t('marketing_automation.portal.preferences.save', 'Save preferences') })] })] }) }));
}
