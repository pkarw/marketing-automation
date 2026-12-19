'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
type Values = Record<string, unknown>;
type Field = {
    label: string;
    value: string;
};
const SAMPLE = {
    name: 'Anna Kowalska',
    order: '4 850,00 PLN',
    rfm: 'Champions',
    brand: 'Sklep PL',
};
const COLOR_PRESETS = ['neutral', 'success', 'warning', 'critical', 'brand', 'info'] as const;
function fieldsOf(values: Values): Field[] {
    return Array.isArray(values.fields) ? values.fields as Field[] : [
        { label: 'Customer', value: SAMPLE.name },
        { label: 'Order value', value: SAMPLE.order },
    ];
}
export function NotifyChannelInspector({ kind, values, onChange, }: {
    kind: 'slack' | 'teams';
    values: Values;
    onChange: (next: Values) => void;
}) {
    const t = useT();
    const [testResult, setTestResult] = React.useState<string | null>(null);
    const fields = fieldsOf(values);
    const title = typeof values.title === 'string' ? values.title : t('marketing_automation.v10.slack.defaultTitle', 'New VIP customer placed an order');
    const color = typeof values.color === 'string' ? values.color : 'success';
    const ctaEnabled = values.ctaEnabled !== false;
    const missing = values.missingExtension === true;
    if (missing) {
        return (<Alert status="warning">
        <AlertDescription>
          {t('marketing_automation.v10.missingExtension', 'Missing extension: the package is not loaded. New runs skip this step safely.')}
        </AlertDescription>
      </Alert>);
    }
    return (<div className="grid gap-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <Label>{t('marketing_automation.v10.slack.connection', 'Connection / channel')}</Label>
        <Select value={typeof values.connectorId === 'string' ? values.connectorId : 'default'} onValueChange={(connectorId) => onChange({ ...values, connectorId })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="default">{kind === 'slack' ? t('marketing_automation.v10.slack.defaultChannel', 'Primary Slack connection') : t('marketing_automation.v10.teams.defaultChannel', 'Primary Teams connection')}</SelectItem>
          </SelectContent>
        </Select>
        <Label>{t('marketing_automation.v10.slack.color', 'Status bar color')}</Label>
        <RadioGroup value={color} onValueChange={(next) => onChange({ ...values, color: next })} className="grid grid-cols-2 gap-2">
          {COLOR_PRESETS.map((preset) => (<label key={preset} className="flex items-center gap-2 text-sm">
              <Radio value={preset}/>
              {t(`marketing_automation.v10.color.${preset}`, preset)}
            </label>))}
        </RadioGroup>
        <Label>{t('marketing_automation.v10.slack.title', 'Card title')}</Label>
        <Input value={title} onChange={(event) => onChange({ ...values, title: event.target.value })}/>
        <div className="flex flex-wrap gap-1">
          <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...values, title: `${title} ${SAMPLE.name}` })}>
            <Badge>{t('marketing_automation.v10.var.fullName', 'Full name')}</Badge>
          </Button>
        </div>
        {fields.map((field, index) => (<div key={`${field.label}-${index}`} className="grid grid-cols-2 gap-2">
            <Input value={field.label} onChange={(event) => {
                const next = fields.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item);
                onChange({ ...values, fields: next });
            }}/>
            <Select value={field.value} onValueChange={(value) => {
                const next = fields.map((item, itemIndex) => itemIndex === index ? { ...item, value } : item);
                onChange({ ...values, fields: next });
            }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={SAMPLE.name}>{t('marketing_automation.v10.var.fullName', 'Full name')}</SelectItem>
                <SelectItem value={SAMPLE.order}>{t('marketing_automation.v10.var.orderValue', 'Order value')}</SelectItem>
                <SelectItem value={SAMPLE.rfm}>{t('marketing_automation.v10.var.rfm', 'RFM segment')}</SelectItem>
                <SelectItem value={SAMPLE.brand}>{t('marketing_automation.v10.var.brand', 'Brand name')}</SelectItem>
              </SelectContent>
            </Select>
          </div>))}
        <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...values, fields: [...fields, { label: t('marketing_automation.v10.var.brand', 'Brand name'), value: SAMPLE.brand }] })}>
          {t('marketing_automation.v10.slack.addField', 'Add metric field')}
        </Button>
        <SwitchField label={t('marketing_automation.v10.slack.cta', 'Action button')} checked={ctaEnabled} onCheckedChange={(checked) => onChange({ ...values, ctaEnabled: checked === true })}/>
        {ctaEnabled ? (<>
            <Input value={typeof values.ctaLabel === 'string' ? values.ctaLabel : t('marketing_automation.v10.slack.ctaDefault', 'Open CRM profile')} onChange={(event) => onChange({ ...values, ctaLabel: event.target.value })}/>
            <Select value={typeof values.ctaTarget === 'string' ? values.ctaTarget : 'crm'} onValueChange={(ctaTarget) => onChange({ ...values, ctaTarget, ctaUrl: ctaTarget === 'custom' ? values.ctaUrl : 'https://app.example/crm' })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="crm">{t('marketing_automation.v10.cta.crm', 'Contact profile in CRM')}</SelectItem>
                <SelectItem value="order">{t('marketing_automation.v10.cta.order', 'Order details')}</SelectItem>
                <SelectItem value="deal">{t('marketing_automation.v10.cta.deal', 'Deal details')}</SelectItem>
                <SelectItem value="campaign">{t('marketing_automation.v10.cta.campaign', 'Campaign report')}</SelectItem>
                <SelectItem value="custom">{t('marketing_automation.v10.cta.custom', 'Custom HTTPS link')}</SelectItem>
              </SelectContent>
            </Select>
          </>) : null}
        <Button type="button" variant="outline" onClick={() => {
            const id = typeof values.connectorId === 'string' && values.connectorId !== 'default' ? values.connectorId : '';
            if (!id) {
                setTestResult(t('marketing_automation.v10.connectFirst', 'Connect Slack or Teams first'));
                return;
            }
            void apiCall<{
                httpStatus?: number;
                durationMs?: number;
            }>(`/api/marketing_automation/connectors/ecosystem/${id}/test`, { method: 'POST' }).then((result) => {
                setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`);
            });
        }}>
          {t('marketing_automation.v10.sendTestChannel', 'Send test to channel')}
        </Button>
        {testResult ? <p className="text-sm text-muted-foreground">{testResult}</p> : null}
      </div>
      <div className="min-w-0 rounded-lg border border-border p-3">
        <div className="mb-2 text-xs text-muted-foreground">{kind === 'slack' ? t('marketing_automation.v10.slack.preview', 'Live preview (Slack Block Kit)') : t('marketing_automation.v10.teams.preview', 'Live preview (Adaptive Card)')}</div>
        <div className="rounded-md border-l-4 bg-card p-3" style={{ borderLeftColor: color === 'critical' ? '#dc2626' : color === 'warning' ? '#d97706' : '#16a34a' }}>
          <div className="font-semibold">{title.replace(/\{\{[^}]+\}\}/g, SAMPLE.name)}</div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {fields.map((field) => (<div key={field.label}>
                <div className="text-muted-foreground">{field.label}</div>
                <div>{field.value.replace(/\{\{[^}]+\}\}/g, SAMPLE.name)}</div>
              </div>))}
          </div>
          {ctaEnabled ? <div className="mt-3 text-sm text-primary">{typeof values.ctaLabel === 'string' ? values.ctaLabel : t('marketing_automation.v10.slack.ctaDefault', 'Open CRM profile')}</div> : null}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{t('marketing_automation.v10.previewSample', 'Preview data: Anna Kowalska (sample)')}</p>
      </div>
    </div>);
}
