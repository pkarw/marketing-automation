'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
const SAMPLE = {
    name: 'Anna Kowalska',
    order: '4 850,00 PLN',
    rfm: 'Champions',
    brand: 'Sklep PL',
};
const COLOR_PRESETS = ['neutral', 'success', 'warning', 'critical', 'brand', 'info'];
function fieldsOf(values) {
    return Array.isArray(values.fields) ? values.fields : [
        { label: 'Customer', value: SAMPLE.name },
        { label: 'Order value', value: SAMPLE.order },
    ];
}
export function NotifyChannelInspector({ kind, values, onChange, }) {
    const t = useT();
    const [testResult, setTestResult] = React.useState(null);
    const fields = fieldsOf(values);
    const title = typeof values.title === 'string' ? values.title : t('marketing_automation.v10.slack.defaultTitle', 'New VIP customer placed an order');
    const color = typeof values.color === 'string' ? values.color : 'success';
    const ctaEnabled = values.ctaEnabled !== false;
    const missing = values.missingExtension === true;
    if (missing) {
        return (_jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.v10.missingExtension', 'Missing extension: the package is not loaded. New runs skip this step safely.') }) }));
    }
    return (_jsxs("div", { className: "grid gap-4 lg:grid-cols-2", children: [_jsxs("div", { className: "min-w-0 space-y-3", children: [_jsx(Label, { children: t('marketing_automation.v10.slack.connection', 'Connection / channel') }), _jsxs(Select, { value: typeof values.connectorId === 'string' ? values.connectorId : 'default', onValueChange: (connectorId) => onChange({ ...values, connectorId }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: _jsx(SelectItem, { value: "default", children: kind === 'slack' ? t('marketing_automation.v10.slack.defaultChannel', 'Primary Slack connection') : t('marketing_automation.v10.teams.defaultChannel', 'Primary Teams connection') }) })] }), _jsx(Label, { children: t('marketing_automation.v10.slack.color', 'Status bar color') }), _jsx(RadioGroup, { value: color, onValueChange: (next) => onChange({ ...values, color: next }), className: "grid grid-cols-2 gap-2", children: COLOR_PRESETS.map((preset) => (_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: preset }), t(`marketing_automation.v10.color.${preset}`, preset)] }, preset))) }), _jsx(Label, { children: t('marketing_automation.v10.slack.title', 'Card title') }), _jsx(Input, { value: title, onChange: (event) => onChange({ ...values, title: event.target.value }) }), _jsx("div", { className: "flex flex-wrap gap-1", children: _jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => onChange({ ...values, title: `${title} ${SAMPLE.name}` }), children: _jsx(Badge, { children: t('marketing_automation.v10.var.fullName', 'Full name') }) }) }), fields.map((field, index) => (_jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx(Input, { value: field.label, onChange: (event) => {
                                    const next = fields.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item);
                                    onChange({ ...values, fields: next });
                                } }), _jsxs(Select, { value: field.value, onValueChange: (value) => {
                                    const next = fields.map((item, itemIndex) => itemIndex === index ? { ...item, value } : item);
                                    onChange({ ...values, fields: next });
                                }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: SAMPLE.name, children: t('marketing_automation.v10.var.fullName', 'Full name') }), _jsx(SelectItem, { value: SAMPLE.order, children: t('marketing_automation.v10.var.orderValue', 'Order value') }), _jsx(SelectItem, { value: SAMPLE.rfm, children: t('marketing_automation.v10.var.rfm', 'RFM segment') }), _jsx(SelectItem, { value: SAMPLE.brand, children: t('marketing_automation.v10.var.brand', 'Brand name') })] })] })] }, `${field.label}-${index}`))), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onChange({ ...values, fields: [...fields, { label: t('marketing_automation.v10.var.brand', 'Brand name'), value: SAMPLE.brand }] }), children: t('marketing_automation.v10.slack.addField', 'Add metric field') }), _jsx(SwitchField, { label: t('marketing_automation.v10.slack.cta', 'Action button'), checked: ctaEnabled, onCheckedChange: (checked) => onChange({ ...values, ctaEnabled: checked === true }) }), ctaEnabled ? (_jsxs(_Fragment, { children: [_jsx(Input, { value: typeof values.ctaLabel === 'string' ? values.ctaLabel : t('marketing_automation.v10.slack.ctaDefault', 'Open CRM profile'), onChange: (event) => onChange({ ...values, ctaLabel: event.target.value }) }), _jsxs(Select, { value: typeof values.ctaTarget === 'string' ? values.ctaTarget : 'crm', onValueChange: (ctaTarget) => onChange({ ...values, ctaTarget, ctaUrl: ctaTarget === 'custom' ? values.ctaUrl : 'https://app.example/crm' }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "crm", children: t('marketing_automation.v10.cta.crm', 'Contact profile in CRM') }), _jsx(SelectItem, { value: "order", children: t('marketing_automation.v10.cta.order', 'Order details') }), _jsx(SelectItem, { value: "deal", children: t('marketing_automation.v10.cta.deal', 'Deal details') }), _jsx(SelectItem, { value: "campaign", children: t('marketing_automation.v10.cta.campaign', 'Campaign report') }), _jsx(SelectItem, { value: "custom", children: t('marketing_automation.v10.cta.custom', 'Custom HTTPS link') })] })] })] })) : null, _jsx(Button, { type: "button", variant: "outline", onClick: () => {
                            const id = typeof values.connectorId === 'string' && values.connectorId !== 'default' ? values.connectorId : '';
                            if (!id) {
                                setTestResult(t('marketing_automation.v10.connectFirst', 'Connect Slack or Teams first'));
                                return;
                            }
                            void apiCall(`/api/marketing_automation/connectors/ecosystem/${id}/test`, { method: 'POST' }).then((result) => {
                                setTestResult(`${result.result?.httpStatus ?? '—'} · ${result.result?.durationMs ?? 0} ms`);
                            });
                        }, children: t('marketing_automation.v10.sendTestChannel', 'Send test to channel') }), testResult ? _jsx("p", { className: "text-sm text-muted-foreground", children: testResult }) : null] }), _jsxs("div", { className: "min-w-0 rounded-lg border border-border p-3", children: [_jsx("div", { className: "mb-2 text-xs text-muted-foreground", children: kind === 'slack' ? t('marketing_automation.v10.slack.preview', 'Live preview (Slack Block Kit)') : t('marketing_automation.v10.teams.preview', 'Live preview (Adaptive Card)') }), _jsxs("div", { className: "rounded-md border-l-4 bg-card p-3", style: { borderLeftColor: color === 'critical' ? '#dc2626' : color === 'warning' ? '#d97706' : '#16a34a' }, children: [_jsx("div", { className: "font-semibold", children: title.replace(/\{\{[^}]+\}\}/g, SAMPLE.name) }), _jsx("div", { className: "mt-2 grid grid-cols-2 gap-2 text-sm", children: fields.map((field) => (_jsxs("div", { children: [_jsx("div", { className: "text-muted-foreground", children: field.label }), _jsx("div", { children: field.value.replace(/\{\{[^}]+\}\}/g, SAMPLE.name) })] }, field.label))) }), ctaEnabled ? _jsx("div", { className: "mt-3 text-sm text-primary", children: typeof values.ctaLabel === 'string' ? values.ctaLabel : t('marketing_automation.v10.slack.ctaDefault', 'Open CRM profile') }) : null] }), _jsx("p", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.v10.previewSample', 'Preview data: Anna Kowalska (sample)') })] })] }));
}
