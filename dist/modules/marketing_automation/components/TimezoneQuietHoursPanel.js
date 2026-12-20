'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Label } from "@open-mercato/ui/primitives/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { ComboboxInput } from "@open-mercato/ui/backend/inputs/ComboboxInput";
import { DatePicker } from "@open-mercato/ui/primitives/date-picker";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { IANA_TIME_ZONES } from "../lib/timezone-settings.js";
import { useMarketingMutation } from "./useMarketingMutation.js";
export function TimezoneQuietHoursPanel() {
    const t = useT();
    const runMutation = useMarketingMutation('quiet-hours');
    const [zone, setZone] = React.useState('Europe/Warsaw');
    const [brandZone, setBrandZone] = React.useState('Europe/Warsaw');
    const [enabled, setEnabled] = React.useState(true);
    const [startHour, setStartHour] = React.useState('22');
    const [endHour, setEndHour] = React.useState('8');
    const [action, setAction] = React.useState('defer');
    const [when, setWhen] = React.useState(new Date('2026-03-29T01:30:00.000Z'));
    const [rows, setRows] = React.useState([]);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/settings/quiet-hours').then((result) => {
            const settings = result.result?.settings;
            if (!settings)
                return;
            setZone(settings.defaultTimeZone);
            setBrandZone(settings.brandTimeZone ?? settings.defaultTimeZone);
            setStartHour(String(settings.quietHoursStart));
            setEndHour(String(settings.quietHoursEnd));
            setAction(settings.quietHoursAction);
            setEnabled(true);
        });
    }, []);
    const simulate = React.useCallback(() => {
        void apiCall('/api/marketing_automation/settings/quiet-hours/simulate', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                at: when.toISOString(),
                startHour: Number(startHour),
                endHour: Number(endHour),
                organizationTimeZone: zone,
                brandTimeZone: brandZone,
            }),
        }).then((result) => {
            if (result.ok && result.result)
                setRows(result.result.rows);
        });
    }, [brandZone, endHour, startHour, when, zone]);
    React.useEffect(() => { simulate(); }, [simulate]);
    return (_jsxs("div", { className: "space-y-3 rounded-lg border border-border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.timezone.title', 'Time and quiet hours') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.timezone.cascade', 'Contact timezone, then brand, then organization. UTC is only the last fallback.') }), _jsx(Label, { children: t('marketing_automation.timezone.organization', 'Organization timezone') }), _jsx(ComboboxInput, { value: zone, onChange: setZone, suggestions: [...IANA_TIME_ZONES], placeholder: t('marketing_automation.timezone.pick', 'Choose a timezone') }), _jsx(Label, { children: t('marketing_automation.timezone.brand', 'Brand timezone') }), _jsx(ComboboxInput, { value: brandZone, onChange: setBrandZone, suggestions: [...IANA_TIME_ZONES], placeholder: t('marketing_automation.timezone.pick', 'Choose a timezone') }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Switch, { checked: enabled, onCheckedChange: setEnabled }), _jsx(Label, { children: t('marketing_automation.timezone.quietEnabled', 'Quiet hours enabled') })] }), _jsxs("div", { className: "flex gap-2", children: [_jsxs(Select, { value: startHour, onValueChange: setStartHour, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: Array.from({ length: 24 }, (_, hour) => _jsxs(SelectItem, { value: String(hour), children: [String(hour).padStart(2, '0'), ":00"] }, hour)) })] }), _jsxs(Select, { value: endHour, onValueChange: setEndHour, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: Array.from({ length: 24 }, (_, hour) => _jsxs(SelectItem, { value: String(hour), children: [String(hour).padStart(2, '0'), ":00"] }, hour)) })] })] }), _jsxs(RadioGroup, { value: action, onValueChange: (value) => setAction(value), children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "defer" }), t('marketing_automation.timezone.defer', 'Move to the next allowed window')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "skip" }), t('marketing_automation.timezone.skip', 'Skip the send')] })] }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.timezone.dst', 'A missing spring hour moves to the first legal minute. A repeated autumn hour sends once, protected by idempotency.') }) }), _jsx(DatePicker, { value: when, onChange: (value) => {
                    if (value)
                        setWhen(value);
                } }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { type: "button", variant: "outline", onClick: simulate, children: t('marketing_automation.timezone.simulate', 'Simulate quiet hours') }), _jsx(Button, { type: "button", onClick: () => {
                            void runMutation(() => apiCall('/api/marketing_automation/settings/quiet-hours', {
                                method: 'PUT',
                                headers: { 'content-type': 'application/json' },
                                body: JSON.stringify({
                                    defaultTimeZone: zone,
                                    brandTimeZone: brandZone,
                                    quietHoursStart: Number(startHour),
                                    quietHoursEnd: Number(endHour),
                                    quietHoursAction: action,
                                }),
                            }));
                        }, children: t('marketing_automation.action.save', 'Save') })] }), _jsx("ul", { className: "space-y-1 text-sm", children: rows.map((row) => (_jsxs("li", { children: [row.timeZone, ": ", row.dst !== 'none' ? row.dst : row.quiet ? t('marketing_automation.timezone.quiet', 'quiet') : t('marketing_automation.timezone.open', 'open'), " \u2192 ", row.sendAt] }, row.timeZone))) })] }));
}
