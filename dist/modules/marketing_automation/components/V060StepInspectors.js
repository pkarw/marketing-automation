'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { CounterInput } from "@open-mercato/ui/primitives/counter-input";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { DurationInput } from "@open-mercato/ui/backend/inputs/DurationInput";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { ISSUE_PROMOTION_CODE_DEFAULTS, previewCouponCode } from "../lib/engine/coupon-code.js";
import { SEND_PORTAL_MESSAGE_DEFAULTS, NOTIFY_STAFF_PUSH_DEFAULTS } from "../lib/engine/portal-message.js";
import { substitutePreviewSamples } from "../lib/email/preview-samples.js";
export function IssuePromotionCodeInspector({ values, onChange }) {
    const t = useT();
    const [items, setItems] = React.useState([]);
    const [search, setSearch] = React.useState('');
    React.useEffect(() => {
        void apiCall(`/api/marketing_automation/promotions?search=${encodeURIComponent(search)}`).then((result) => {
            if (result.ok)
                setItems(result.result?.items ?? []);
        });
    }, [search]);
    const prefix = typeof values.prefix === 'string' ? values.prefix : ISSUE_PROMOTION_CODE_DEFAULTS.prefix;
    const randomLength = typeof values.randomLength === 'number' ? values.randomLength : ISSUE_PROMOTION_CODE_DEFAULTS.randomLength;
    const expires = typeof values.expiresInMinutes === 'number' ? values.expiresInMinutes : ISSUE_PROMOTION_CODE_DEFAULTS.expiresInMinutes;
    return (_jsxs("div", { className: "space-y-3", children: [_jsx(Input, { value: search, onChange: (event) => setSearch(event.target.value), placeholder: t('marketing_automation.journey.steps.issuePromotionCode.promotionLabel', 'Search promotions') }), _jsxs(Select, { value: typeof values.promotionId === 'string' ? values.promotionId : '', onValueChange: (promotionId) => onChange({ ...values, promotionId }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.journey.steps.issuePromotionCode.promotionLabel', 'Search promotions'), children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: items.map((item) => _jsx(SelectItem, { value: item.id, children: item.name }, item.id)) })] }), _jsx(Input, { value: prefix, onChange: (event) => onChange({ ...values, prefix: event.target.value.toUpperCase() }), "aria-label": t('marketing_automation.journey.steps.issuePromotionCode.prefix', 'Code prefix') }), _jsxs(Select, { value: String(randomLength), onValueChange: (value) => onChange({ ...values, randomLength: Number(value) }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "5", children: "5" }), _jsx(SelectItem, { value: "6", children: "6" }), _jsx(SelectItem, { value: "8", children: "8" })] })] }), _jsx(DurationInput, { "aria-label": t('marketing_automation.journey.steps.issuePromotionCode.expiry', 'Code validity'), value: `${Math.max(1, Math.round(expires / 60))}h`, onChange: (next) => {
                    const match = /^(\d+)(m|h|d)$/.exec(next.trim());
                    if (!match)
                        return;
                    const minutes = match[2] === 'd' ? Number(match[1]) * 1440 : match[2] === 'h' ? Number(match[1]) * 60 : Number(match[1]);
                    onChange({ ...values, expiresInMinutes: minutes });
                } }), _jsx(CounterInput, { value: typeof values.maxUsesPerCustomer === 'number' ? values.maxUsesPerCustomer : 1, min: 1, max: 10, onChange: (maxUsesPerCustomer) => onChange({ ...values, maxUsesPerCustomer }) }), _jsx(SwitchField, { checked: values.dedupe !== false, onCheckedChange: (checked) => onChange({ ...values, dedupe: checked === true }), label: t('marketing_automation.journey.steps.issuePromotionCode.dedupeHint', 'Reuse an unused code from this campaign') }), _jsxs(SegmentedControl, { value: values.exhaustedPolicy === 'stop' ? 'stop' : 'skip', onValueChange: (exhaustedPolicy) => onChange({ ...values, exhaustedPolicy }), children: [_jsx(SegmentedControlItem, { value: "skip", children: t('marketing_automation.journey.steps.issuePromotionCode.skip', 'Skip and continue') }), _jsx(SegmentedControlItem, { value: "stop", children: t('marketing_automation.journey.steps.issuePromotionCode.stop', 'Stop and notify') })] }), _jsx("div", { className: "rounded-md border border-border p-2 text-sm", children: previewCouponCode(prefix, randomLength) })] }));
}
export function SendPortalMessageInspector({ values, onChange }) {
    const t = useT();
    const [frame, setFrame] = React.useState('desktop');
    const title = substitutePreviewSamples(typeof values.title === 'string' ? values.title : '');
    const body = substitutePreviewSamples(typeof values.body === 'string' ? values.body : '');
    return (_jsxs("div", { className: "space-y-3", children: [_jsxs(SegmentedControl, { value: typeof values.placement === 'string' ? values.placement : SEND_PORTAL_MESSAGE_DEFAULTS.placement, onValueChange: (placement) => onChange({ ...values, placement }), children: [_jsx(SegmentedControlItem, { value: "home", children: t('marketing_automation.journey.steps.sendPortalMessage.home', 'Home') }), _jsx(SegmentedControlItem, { value: "dashboard", children: t('marketing_automation.journey.steps.sendPortalMessage.dashboard', 'Dashboard') }), _jsx(SegmentedControlItem, { value: "both", children: t('marketing_automation.journey.steps.sendPortalMessage.both', 'Both') })] }), _jsx(Input, { value: typeof values.title === 'string' ? values.title : '', onChange: (event) => onChange({ ...values, title: event.target.value }), "aria-label": t('marketing_automation.journey.steps.sendPortalMessage.titleField', 'Headline') }), _jsx(Textarea, { value: typeof values.body === 'string' ? values.body : '', maxLength: 240, onChange: (event) => onChange({ ...values, body: event.target.value }) }), _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.journey.steps.sendPortalMessage.noAccount', 'Contacts without a portal account are skipped.') }), _jsxs(SegmentedControl, { value: frame, onValueChange: (value) => setFrame(value), children: [_jsx(SegmentedControlItem, { value: "desktop", children: "Desktop" }), _jsx(SegmentedControlItem, { value: "mobile", children: "Mobile" })] }), _jsxs("div", { className: "rounded-md border border-border p-3", style: { maxWidth: frame === 'mobile' ? 375 : '100%', width: '100%' }, children: [_jsx("div", { className: "text-sm font-medium", children: title || 'Jan' }), _jsx("div", { className: "text-sm text-muted-foreground", children: body || 'Your cart is still waiting. Use code SAVE-8K4P9M.' })] })] }));
}
export function NotifyStaffPushInspector({ values, onChange }) {
    const t = useT();
    const title = typeof values.title === 'string' ? values.title : '';
    const body = typeof values.body === 'string' ? values.body : '';
    const [alert, setAlert] = React.useState(null);
    return (_jsxs("div", { className: "space-y-3", children: [_jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.journey.steps.notifyStaffPush.staffOnly', 'Internal alert for sales staff. Never sent to customers.') }) }), _jsxs(SegmentedControl, { value: typeof values.recipient === 'string' ? values.recipient : NOTIFY_STAFF_PUSH_DEFAULTS.recipient, onValueChange: (recipient) => onChange({ ...values, recipient }), children: [_jsx(SegmentedControlItem, { value: "crm_owner", children: t('marketing_automation.journey.steps.notifyStaffPush.owner', 'CRM owner') }), _jsx(SegmentedControlItem, { value: "user", children: t('marketing_automation.journey.steps.notifyStaffPush.user', 'Specific user') }), _jsx(SegmentedControlItem, { value: "role", children: t('marketing_automation.journey.steps.notifyStaffPush.role', 'Role') })] }), _jsx(Input, { value: title, maxLength: 65, onChange: (event) => onChange({ ...values, title: event.target.value }) }), _jsxs("div", { className: "text-xs text-muted-foreground", children: [title.length, " / 65"] }), _jsx(Textarea, { value: body, maxLength: 160, onChange: (event) => onChange({ ...values, body: event.target.value }) }), _jsxs("div", { className: "text-xs text-muted-foreground", children: [body.length, " / 160"] }), _jsx(DurationInput, { "aria-label": t('marketing_automation.journey.steps.notifyStaffPush.throttle', 'Throttle window'), value: "4h", onChange: (next) => {
                    const match = /^(\d+)(m|h|d)$/.exec(next.trim());
                    if (!match)
                        return;
                    const minutes = match[2] === 'd' ? Number(match[1]) * 1440 : match[2] === 'h' ? Number(match[1]) * 60 : Number(match[1]);
                    onChange({ ...values, throttleMinutes: minutes, throttleCount: values.throttleCount ?? 1 });
                } }), _jsxs("div", { className: "rounded-xl border border-border bg-muted p-3 text-sm", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: "Open Mercato \u00B7 now" }), _jsx("div", { className: "font-medium", children: substitutePreviewSamples(title) || 'Abandoned B2B cart' }), _jsx("div", { children: substitutePreviewSamples(body) || 'Anna left a cart worth 14 200 PLN.' })] }), alert ? _jsx(Alert, { children: _jsx(AlertDescription, { children: alert }) }) : null, _jsx(Button, { type: "button", variant: "outline", onClick: () => {
                    void apiCall('/api/marketing_automation/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, body }) }).then((result) => {
                        setAlert(result.ok ? t('marketing_automation.journey.steps.notifyStaffPush.testSent', 'Test sent to your phone') : t('marketing_automation.journey.steps.notifyStaffPush.noDevice', 'No registered device. Configure the mobile app first.'));
                    });
                }, children: t('marketing_automation.journey.steps.notifyStaffPush.testButton', 'Send test to my phone') })] }));
}
