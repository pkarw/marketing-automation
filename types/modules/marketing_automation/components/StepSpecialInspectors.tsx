'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { COPY_PLACEHOLDERS } from "../lib/interpolate.js";
import { analyzeSms, toGsm7 } from "../lib/engine/sms-segments.js";
import { substitutePreviewSamples } from "../lib/email/preview-samples.js";
type Pair = {
    key: string;
    value: string;
};
function VariablePicker({ onInsert }: {
    onInsert: (token: string) => void;
}) {
    const t = useT();
    return (<select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value="" onChange={(event) => { if (event.target.value)
        onInsert(event.target.value); }}>
      <option value="">{t('marketing_automation.studio.variablePlaceholder', 'Insert a variable')}</option>
      {COPY_PLACEHOLDERS.map((token) => <option key={token} value={token}>{token}</option>)}
      <option value="{{customer.firstName}}">{'{{customer.firstName}}'}</option>
    </select>);
}
function PairList({ rows, onChange }: {
    rows: Pair[];
    onChange: (rows: Pair[]) => void;
}) {
    const t = useT();
    return (<div className="space-y-2">
      {rows.map((row, index) => (<div key={index} className="grid grid-cols-2 gap-2">
          <Input value={row.key} onChange={(event) => onChange(rows.map((item, i) => i === index ? { ...item, key: event.target.value } : item))} placeholder={t('marketing_automation.webhook.key', 'Key')}/>
          <Input value={row.value} onChange={(event) => onChange(rows.map((item, i) => i === index ? { ...item, value: event.target.value } : item))} placeholder={t('marketing_automation.webhook.value', 'Value')}/>
        </div>))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, { key: '', value: '' }])}>{t('marketing_automation.webhook.addField', 'Add field')}</Button>
    </div>);
}
export function HttpWebhookInspector({ values, onChange }: {
    values: Record<string, unknown>;
    onChange: (next: Record<string, unknown>) => void;
}) {
    const t = useT();
    const bodyFields = Array.isArray(values.bodyFields) ? values.bodyFields as Pair[] : [{ key: 'email', value: '{{customer.email}}' }];
    const headers = Array.isArray(values.headers) ? values.headers as Pair[] : [];
    const [result, setResult] = React.useState<string>('');
    return (<div className="space-y-3">
      <div>
        <Label>{t('marketing_automation.step.http_webhook.param.url', 'URL')}</Label>
        <Input value={typeof values.url === 'string' ? values.url : ''} onChange={(event) => onChange({ ...values, url: event.target.value })}/>
      </div>
      <div>
        <Label>{t('marketing_automation.webhook.auth', 'Authentication')}</Label>
        <SegmentedControl value={typeof values.authType === 'string' ? values.authType : 'none'} onValueChange={(authType) => onChange({ ...values, authType })}>
          <SegmentedControlItem value="none">{t('marketing_automation.webhook.auth.none', 'None')}</SegmentedControlItem>
          <SegmentedControlItem value="bearer">{t('marketing_automation.webhook.auth.bearer', 'Bearer')}</SegmentedControlItem>
          <SegmentedControlItem value="api_key">{t('marketing_automation.webhook.auth.apiKey', 'API Key')}</SegmentedControlItem>
          <SegmentedControlItem value="basic">{t('marketing_automation.webhook.auth.basic', 'Basic')}</SegmentedControlItem>
        </SegmentedControl>
        {values.authType && values.authType !== 'none' ? (<Input className="mt-2" value={typeof values.authSecretName === 'string' ? values.authSecretName : ''} onChange={(event) => onChange({ ...values, authSecretName: event.target.value })} placeholder={t('marketing_automation.webhook.secretName', 'Secret name')}/>) : null}
      </div>
      <div>
        <Label>{t('marketing_automation.webhook.headers', 'Headers')}</Label>
        <PairList rows={headers} onChange={(next) => onChange({ ...values, headers: next })}/>
      </div>
      <div>
        <Label>{t('marketing_automation.webhook.body', 'Body fields')}</Label>
        <VariablePicker onInsert={(token) => onChange({ ...values, bodyFields: [...bodyFields, { key: 'field', value: token }] })}/>
        <PairList rows={bodyFields} onChange={(next) => onChange({ ...values, bodyFields: next, bodyTemplate: undefined })}/>
      </div>
      <Button type="button" variant="outline" onClick={() => {
            void apiCall<{
                status?: number;
                body?: string;
                error?: string;
            }>('/api/marketing_automation/webhooks/test', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    method: values.method ?? 'POST',
                    url: values.url,
                    headers: Object.fromEntries(headers.filter((row) => row.key).map((row) => [row.key, row.value])),
                    body: Object.fromEntries(bodyFields.filter((row) => row.key).map((row) => [row.key, row.value])),
                    auth: { type: values.authType ?? 'none', secretName: values.authSecretName, headerName: values.authHeaderName },
                }),
            }).then((response) => setResult(response.ok ? `${response.result?.status ?? ''} ${response.result?.body ?? ''}` : (response.result?.error ?? t('marketing_automation.webhook.testFailed', 'Test failed'))));
        }}>{t('marketing_automation.webhook.test', 'Test webhook')}</Button>
      {result ? <pre className="overflow-auto rounded-md border p-2 text-xs">{result}</pre> : null}
    </div>);
}
export function SmsInspector({ values, onChange }: {
    values: Record<string, unknown>;
    onChange: (next: Record<string, unknown>) => void;
}) {
    const t = useT();
    const body = typeof values.body === 'string' ? values.body : '';
    const preview = substitutePreviewSamples(body);
    const stats = analyzeSms(preview);
    return (<div className="space-y-3">
      <Label>{t('marketing_automation.step.send_sms.param.body', 'Message')}</Label>
      <VariablePicker onInsert={(token) => onChange({ ...values, body: `${body}${token}` })}/>
      <Textarea value={body} onChange={(event) => onChange({ ...values, body: event.target.value })}/>
      <p className="text-sm text-muted-foreground">{stats.encoding} · {stats.length}/{stats.perSegment} · {stats.segments}</p>
      <Button type="button" variant="outline" onClick={() => onChange({ ...values, body: toGsm7(body) })}>{t('marketing_automation.channels.toGsm7', 'Convert to GSM-7')}</Button>
      <div className="rounded-3xl border bg-muted p-4">
        <div className="ml-auto max-w-[80%] rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground">{preview || t('marketing_automation.channels.previewEmpty', 'Preview')}</div>
      </div>
    </div>);
}
