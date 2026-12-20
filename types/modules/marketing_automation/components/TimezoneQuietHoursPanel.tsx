'use client';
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
type Settings = {
    defaultTimeZone: string;
    brandTimeZone: string | null;
    quietHoursStart: number;
    quietHoursEnd: number;
    quietHoursAction: 'defer' | 'skip';
};
export function TimezoneQuietHoursPanel() {
    const t = useT();
    const runMutation = useMarketingMutation('quiet-hours');
    const [zone, setZone] = React.useState('Europe/Warsaw');
    const [brandZone, setBrandZone] = React.useState('Europe/Warsaw');
    const [enabled, setEnabled] = React.useState(true);
    const [startHour, setStartHour] = React.useState('22');
    const [endHour, setEndHour] = React.useState('8');
    const [action, setAction] = React.useState<'defer' | 'skip'>('defer');
    const [when, setWhen] = React.useState<Date>(new Date('2026-03-29T01:30:00.000Z'));
    const [rows, setRows] = React.useState<Array<{
        timeZone: string;
        dst: string;
        sendAt: string;
        quiet: boolean;
    }>>([]);
    React.useEffect(() => {
        void apiCall<{
            settings?: Settings;
        }>('/api/marketing_automation/settings/quiet-hours').then((result) => {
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
        void apiCall<{
            rows: Array<{
                timeZone: string;
                dst: string;
                sendAt: string;
                quiet: boolean;
            }>;
        }>('/api/marketing_automation/settings/quiet-hours/simulate', {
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
    return (<div className="space-y-3 rounded-lg border border-border p-4">
      <div className="font-medium">{t('marketing_automation.timezone.title', 'Time and quiet hours')}</div>
      <p className="text-sm text-muted-foreground">{t('marketing_automation.timezone.cascade', 'Contact timezone, then brand, then organization. UTC is only the last fallback.')}</p>
      <Label>{t('marketing_automation.timezone.organization', 'Organization timezone')}</Label>
      <ComboboxInput value={zone} onChange={setZone} suggestions={[...IANA_TIME_ZONES]} placeholder={t('marketing_automation.timezone.pick', 'Choose a timezone')}/>
      <Label>{t('marketing_automation.timezone.brand', 'Brand timezone')}</Label>
      <ComboboxInput value={brandZone} onChange={setBrandZone} suggestions={[...IANA_TIME_ZONES]} placeholder={t('marketing_automation.timezone.pick', 'Choose a timezone')}/>
      <div className="flex items-center gap-2">
        <Switch checked={enabled} onCheckedChange={setEnabled}/>
        <Label>{t('marketing_automation.timezone.quietEnabled', 'Quiet hours enabled')}</Label>
      </div>
      <div className="flex gap-2">
        <Select value={startHour} onValueChange={setStartHour}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{Array.from({ length: 24 }, (_, hour) => <SelectItem key={hour} value={String(hour)}>{String(hour).padStart(2, '0')}:00</SelectItem>)}</SelectContent>
        </Select>
        <Select value={endHour} onValueChange={setEndHour}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{Array.from({ length: 24 }, (_, hour) => <SelectItem key={hour} value={String(hour)}>{String(hour).padStart(2, '0')}:00</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <RadioGroup value={action} onValueChange={(value) => setAction(value as 'defer' | 'skip')}>
        <label className="flex items-center gap-2 text-sm"><Radio value="defer"/>{t('marketing_automation.timezone.defer', 'Move to the next allowed window')}</label>
        <label className="flex items-center gap-2 text-sm"><Radio value="skip"/>{t('marketing_automation.timezone.skip', 'Skip the send')}</label>
      </RadioGroup>
      <Alert>
        <AlertDescription>{t('marketing_automation.timezone.dst', 'A missing spring hour moves to the first legal minute. A repeated autumn hour sends once, protected by idempotency.')}</AlertDescription>
      </Alert>
      <DatePicker value={when} onChange={(value) => { if (value)
        setWhen(value); }}/>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={simulate}>{t('marketing_automation.timezone.simulate', 'Simulate quiet hours')}</Button>
        <Button type="button" onClick={() => {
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
        }}>{t('marketing_automation.action.save', 'Save')}</Button>
      </div>
      <ul className="space-y-1 text-sm">
        {rows.map((row) => (<li key={row.timeZone}>{row.timeZone}: {row.dst !== 'none' ? row.dst : row.quiet ? t('marketing_automation.timezone.quiet', 'quiet') : t('marketing_automation.timezone.open', 'open')} → {row.sendAt}</li>))}
      </ul>
    </div>);
}
