"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { HintText } from "@open-mercato/ui/primitives/hint-text";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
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
                    onLimit: result.result.policy.onLimit,
                    maxDeferHours: result.result.policy.maxDeferHours,
                    allowHighPriorityOverflow: result.result.policy.allowHighPriorityOverflow,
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
    return (_jsxs("div", { className: "space-y-3 rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.v08.fatigue.title', 'Frequency Governance 2.0') }), _jsx(SwitchField, { label: t('marketing_automation.v08.fatigue.enabled', 'Shared email, SMS and portal budget'), checked: policy.enabled, onCheckedChange: (checked) => setPolicy({ ...policy, enabled: checked === true }) }), !policy.enabled ? (_jsx(HintText, { children: t('marketing_automation.v08.fatigue.off', 'No global frequency limit. Customer portal preferences and Smart Guards still apply.') })) : (_jsxs(_Fragment, { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.scope', 'Budget scope') }), _jsxs(Select, { value: policy.scope, onValueChange: (value) => setPolicy({ ...policy, scope: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "tenant", children: t('marketing_automation.v08.fatigue.scope.global', 'Global for the tenant') }), _jsx(SelectItem, { value: "sales_channel", children: t('marketing_automation.v08.fatigue.scope.perChannel', 'Separate budget per brand') })] })] }), _jsxs("div", { className: "grid gap-2 md:grid-cols-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.max24h', 'Messages per 24 hours') }), _jsx(Input, { type: "number", value: policy.max24h, onChange: (event) => setPolicy({ ...policy, max24h: Number(event.target.value) }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.max7d', 'Messages per 7 days') }), _jsx(Input, { type: "number", value: policy.max7d, onChange: (event) => setPolicy({ ...policy, max7d: Number(event.target.value) }) })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v08.fatigue.maxDefer', 'Maximum deferral (hours)') }), _jsx(Input, { type: "number", value: policy.maxDeferHours, onChange: (event) => setPolicy({ ...policy, maxDeferHours: Number(event.target.value) }) })] })] }), _jsxs(Select, { value: policy.onLimit, onValueChange: (value) => setPolicy({ ...policy, onLimit: value }), children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "defer_until_slot", children: t('marketing_automation.v08.fatigue.action.defer', 'Move to the next free slot') }), _jsx(SelectItem, { value: "skip", children: t('marketing_automation.v08.fatigue.action.skip', 'Skip immediately') })] })] }), _jsx(HintText, { children: t('marketing_automation.v08.fatigue.transactional', 'Transactional and double opt-in messages never use this budget.') })] })), report ? (_jsxs("p", { className: "text-sm text-muted-foreground", children: [t('marketing_automation.v08.fatigue.report', 'Last 7 days'), ": ", report.sent, " / ", report.deferred, " / ", report.skipped] })) : null, _jsx(Button, { onClick: () => { void save(); }, children: t('marketing_automation.action.save', 'Save') })] }));
}
