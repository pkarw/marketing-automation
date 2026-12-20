"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { HintText } from "@open-mercato/ui/primitives/hint-text";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@open-mercato/ui/primitives/table";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
const FATIGUE_REASON_KEYS = [
    'within_budget',
    'transactional_or_doi',
    'transactional_exempt',
    'customer_snooze',
    'preference_cap',
    'policy_off',
    'channel_email',
    'channel_sms',
    'channel_portal',
    'channel_push',
    'limit_24h',
    'limit_7d',
    'limit_30d',
    '7d_cap_reached',
    'concurrent_cap',
];
function fatigueReasonLabel(t, reason) {
    if (FATIGUE_REASON_KEYS.includes(reason)) {
        return t(`marketing_automation.v08.fatigue.reason.${reason}`, 'Other frequency decision');
    }
    return t('marketing_automation.v08.fatigue.reason.unknown', 'Other frequency decision');
}
export function FatigueGovernancePanel() {
    const t = useT();
    const runMutation = useMarketingMutation('fatigue');
    const [policy, setPolicy] = React.useState(null);
    const [report, setReport] = React.useState(null);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/settings/fatigue-policy').then((result) => {
            if (result.ok && result.result) {
                setPolicy({
                    enabled: result.result.policy.enabled,
                    scope: result.result.policy.scope ?? 'tenant',
                    max24h: result.result.policy.max24h,
                    max7d: result.result.policy.max7d,
                    max30d: result.result.policy.max30d ?? null,
                    channelCaps: result.result.policy.channelCaps ?? {},
                    onLimit: result.result.policy.onLimit,
                    maxDeferHours: result.result.policy.maxDeferHours,
                    allowHighPriorityOverflow: result.result.policy.allowHighPriorityOverflow,
                    respectQuietHours: result.result.policy.respectQuietHours !== false,
                });
                setReport(result.result.report);
            }
        });
    }, []);
    if (!policy)
        return null;
    const save = async () => {
        await runMutation(() => apiCall('/api/marketing_automation/settings/fatigue-policy', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(policy),
        }));
    };
    return (_jsxs("div", { className: "space-y-3 rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v08.fatigue.title', 'Frequency Governance 2.0') }), _jsx(SwitchField, { label: t('marketing_automation.v08.fatigue.enabled', 'Shared email, SMS and portal budget'), checked: policy.enabled, onCheckedChange: (checked) => setPolicy({ ...policy, enabled: checked === true }) }), !policy.enabled ? (_jsx(HintText, { children: t('marketing_automation.v08.fatigue.off', 'No global frequency limit. Customer portal preferences and Smart Guards still apply.') })) : (_jsxs(_Fragment, { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.scope', 'Budget scope') }), _jsxs(Select, { value: policy.scope, onValueChange: (value) => setPolicy({ ...policy, scope: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "tenant", children: t('marketing_automation.v08.fatigue.scope.global', 'Global for the tenant') }), _jsx(SelectItem, { value: "sales_channel", children: t('marketing_automation.v08.fatigue.scope.perChannel', 'Separate budget per brand') })] })] }), _jsxs("div", { className: "grid gap-2 md:grid-cols-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.max24h', 'Messages per 24 hours') }), _jsx(Input, { type: "number", value: policy.max24h, onChange: (event) => setPolicy({ ...policy, max24h: Number(event.target.value) }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.max7d', 'Messages per 7 days') }), _jsx(Input, { type: "number", value: policy.max7d, onChange: (event) => setPolicy({ ...policy, max7d: Number(event.target.value) }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.max30d', 'Messages per 30 days') }), _jsx(Input, { type: "number", value: policy.max30d ?? '', onChange: (event) => setPolicy({ ...policy, max30d: event.target.value === '' ? null : Number(event.target.value) }) })] })] }), _jsxs("div", { className: "grid gap-2 md:grid-cols-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.channelEmail', 'Email cap per 7 days') }), _jsx(Input, { type: "number", value: policy.channelCaps.email ?? '', onChange: (event) => setPolicy({ ...policy, channelCaps: { ...policy.channelCaps, email: event.target.value === '' ? undefined : Number(event.target.value) } }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.channelSms', 'SMS cap per 7 days') }), _jsx(Input, { type: "number", value: policy.channelCaps.sms ?? '', onChange: (event) => setPolicy({ ...policy, channelCaps: { ...policy.channelCaps, sms: event.target.value === '' ? undefined : Number(event.target.value) } }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.channelPortal', 'Portal cap per 7 days') }), _jsx(Input, { type: "number", value: policy.channelCaps.portal ?? '', onChange: (event) => setPolicy({ ...policy, channelCaps: { ...policy.channelCaps, portal: event.target.value === '' ? undefined : Number(event.target.value) } }) })] })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.maxDefer', 'Maximum deferral (hours)') }), _jsx(Input, { type: "number", value: policy.maxDeferHours, onChange: (event) => setPolicy({ ...policy, maxDeferHours: Number(event.target.value) }) })] }), _jsx(SwitchField, { label: t('marketing_automation.v08.fatigue.quietHours', 'Respect quiet hours'), checked: policy.respectQuietHours, onCheckedChange: (checked) => setPolicy({ ...policy, respectQuietHours: checked === true }) }), _jsxs(Select, { value: policy.onLimit, onValueChange: (value) => setPolicy({ ...policy, onLimit: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "defer_until_slot", children: t('marketing_automation.v08.fatigue.action.defer', 'Move to the next free slot') }), _jsx(SelectItem, { value: "skip", children: t('marketing_automation.v08.fatigue.action.skip', 'Skip immediately') })] })] }), _jsx(HintText, { children: t('marketing_automation.v08.fatigue.transactional', 'Transactional and double opt-in messages never use this budget.') })] })), report ? (_jsxs("div", { className: "grid gap-2 md:grid-cols-3", children: [_jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.fatigue.kpi.sent', 'Sent in the last 7 days') }), _jsx("div", { className: "text-lg font-medium", children: report.sent })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.fatigue.kpi.deferred', 'Deferred') }), _jsx("div", { className: "text-lg font-medium", children: report.deferred })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v08.fatigue.kpi.skipped', 'Skipped') }), _jsx("div", { className: "text-lg font-medium", children: report.skipped })] })] })) : null, report?.decisions && report.decisions.length > 0 ? (_jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.v08.fatigue.decision.channel', 'Channel') }), _jsx(TableHead, { children: t('marketing_automation.v08.fatigue.decision.action', 'Decision') }), _jsx(TableHead, { children: t('marketing_automation.v08.fatigue.decision.reason', 'Reason') }), _jsx(TableHead, { children: t('marketing_automation.v08.fatigue.decision.when', 'When') })] }) }), _jsx(TableBody, { children: report.decisions.map((decision) => (_jsxs(TableRow, { children: [_jsx(TableCell, { children: t(`marketing_automation.v08.fatigue.channel.${decision.channel}`, decision.channel) }), _jsx(TableCell, { children: t(`marketing_automation.v08.fatigue.decision.${decision.action}`, decision.action) }), _jsx(TableCell, { children: fatigueReasonLabel(t, decision.reason) }), _jsx(TableCell, { children: new Date(decision.createdAt).toLocaleString() })] }, decision.id))) })] })) : (_jsx(HintText, { children: t('marketing_automation.v08.fatigue.noDecisions', 'No frequency decisions in the last 7 days.') })), _jsx(Button, { onClick: () => { void save(); }, children: t('marketing_automation.action.save', 'Save') })] }));
}
