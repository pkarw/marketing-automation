'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
function VariablePicker({ onInsert }) {
    const t = useT();
    return (_jsxs("select", { className: "h-9 w-full rounded-md border border-input bg-background px-2 text-sm", value: "", onChange: (event) => {
            if (event.target.value)
                onInsert(event.target.value);
        }, children: [_jsx("option", { value: "", children: t('marketing_automation.studio.variablePlaceholder', 'Insert a variable') }), COPY_PLACEHOLDERS.map((token) => _jsx("option", { value: token, children: token }, token)), _jsx("option", { value: "{{customer.firstName}}", children: '{{customer.firstName}}' })] }));
}
function PairList({ rows, onChange }) {
    const t = useT();
    return (_jsxs("div", { className: "space-y-2", children: [rows.map((row, index) => (_jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx(Input, { value: row.key, onChange: (event) => onChange(rows.map((item, i) => i === index ? { ...item, key: event.target.value } : item)), placeholder: t('marketing_automation.webhook.key', 'Key') }), _jsx(Input, { value: row.value, onChange: (event) => onChange(rows.map((item, i) => i === index ? { ...item, value: event.target.value } : item)), placeholder: t('marketing_automation.webhook.value', 'Value') })] }, index))), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onChange([...rows, { key: '', value: '' }]), children: t('marketing_automation.webhook.addField', 'Add field') })] }));
}
export function HttpWebhookInspector({ values, onChange }) {
    const t = useT();
    const bodyFields = Array.isArray(values.bodyFields) ? values.bodyFields : [{ key: 'email', value: '{{customer.email}}' }];
    const headers = Array.isArray(values.headers) ? values.headers : [];
    const [result, setResult] = React.useState('');
    return (_jsxs("div", { className: "space-y-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.step.http_webhook.param.url', 'URL') }), _jsx(Input, { value: typeof values.url === 'string' ? values.url : '', onChange: (event) => onChange({ ...values, url: event.target.value }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.webhook.auth', 'Authentication') }), _jsxs(SegmentedControl, { value: typeof values.authType === 'string' ? values.authType : 'none', onValueChange: (authType) => onChange({ ...values, authType }), children: [_jsx(SegmentedControlItem, { value: "none", children: t('marketing_automation.webhook.auth.none', 'None') }), _jsx(SegmentedControlItem, { value: "bearer", children: t('marketing_automation.webhook.auth.bearer', 'Bearer') }), _jsx(SegmentedControlItem, { value: "api_key", children: t('marketing_automation.webhook.auth.apiKey', 'API Key') }), _jsx(SegmentedControlItem, { value: "basic", children: t('marketing_automation.webhook.auth.basic', 'Basic') })] }), values.authType && values.authType !== 'none' ? (_jsx(Input, { className: "mt-2", value: typeof values.authSecretName === 'string' ? values.authSecretName : '', onChange: (event) => onChange({ ...values, authSecretName: event.target.value }), placeholder: t('marketing_automation.webhook.secretName', 'Secret name') })) : null] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.webhook.headers', 'Headers') }), _jsx(PairList, { rows: headers, onChange: (next) => onChange({ ...values, headers: next }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.webhook.body', 'Body fields') }), _jsx(VariablePicker, { onInsert: (token) => onChange({ ...values, bodyFields: [...bodyFields, { key: 'field', value: token }] }) }), _jsx(PairList, { rows: bodyFields, onChange: (next) => onChange({ ...values, bodyFields: next, bodyTemplate: undefined }) })] }), _jsx(Button, { type: "button", variant: "outline", onClick: () => {
                    void apiCall('/api/marketing_automation/webhooks/test', {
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
                }, children: t('marketing_automation.webhook.test', 'Test webhook') }), result ? _jsx("pre", { className: "overflow-auto rounded-md border p-2 text-xs", children: result }) : null] }));
}
export function SmsInspector({ values, onChange }) {
    const t = useT();
    const body = typeof values.body === 'string' ? values.body : '';
    const preview = substitutePreviewSamples(body);
    const stats = analyzeSms(preview);
    return (_jsxs("div", { className: "space-y-3", children: [_jsx(Label, { children: t('marketing_automation.step.send_sms.param.body', 'Message') }), _jsx(VariablePicker, { onInsert: (token) => onChange({ ...values, body: `${body}${token}` }) }), _jsx(Textarea, { value: body, onChange: (event) => onChange({ ...values, body: event.target.value }) }), _jsxs("p", { className: "text-sm text-muted-foreground", children: [stats.encoding, " \u00B7 ", stats.length, "/", stats.perSegment, " \u00B7 ", stats.segments] }), _jsx(Button, { type: "button", variant: "outline", onClick: () => onChange({ ...values, body: toGsm7(body) }), children: t('marketing_automation.channels.toGsm7', 'Convert to GSM-7') }), _jsx("div", { className: "rounded-3xl border bg-muted p-4", children: _jsx("div", { className: "ml-auto max-w-[80%] rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground", children: preview || t('marketing_automation.channels.previewEmpty', 'Preview') }) })] }));
}
