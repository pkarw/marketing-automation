'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { ComboboxInput } from "@open-mercato/ui/backend/inputs/ComboboxInput";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { RFM_GROUPS } from "../../lib/engine/rfm-groups.js";
const EMPTY = { enabled: false, combinator: 'and', rules: [] };
export function VisibilityPanel({ value, onChange, }) {
    const t = useT();
    const policy = value ?? EMPTY;
    const [segments, setSegments] = React.useState([]);
    const [locales, setLocales] = React.useState([]);
    const [groups, setGroups] = React.useState([]);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/palette').then((result) => {
            if (!result.ok)
                return;
            setSegments(result.result?.audienceOptions?.segments ?? []);
            setLocales(result.result?.audienceOptions?.locales ?? []);
        });
        void apiCall('/api/customer-groups?pageSize=100').then((result) => {
            if (!result.ok)
                return;
            setGroups((result.result?.items ?? []).filter((item) => item.id).map((item) => ({ value: item.name ?? item.id, label: item.name ?? item.id })));
        });
    }, []);
    const optionsFor = (dimension) => {
        if (dimension === 'segment')
            return segments;
        if (dimension === 'customer_groups')
            return groups;
        if (dimension === 'rfm')
            return RFM_GROUPS.map((group) => ({ value: group, label: group }));
        return locales;
    };
    return (_jsxs("div", { className: "space-y-2 rounded-md border border-border p-2", children: [_jsx(SwitchField, { checked: policy.enabled, onCheckedChange: (checked) => onChange({ ...policy, enabled: checked === true }), label: t('marketing_automation.emailStudio.visibility.title', 'Show block only if') }), policy.enabled ? (_jsxs(_Fragment, { children: [_jsxs(SegmentedControl, { value: policy.combinator, onValueChange: (combinator) => onChange({ ...policy, combinator: combinator }), children: [_jsx(SegmentedControlItem, { value: "and", children: t('marketing_automation.emailStudio.visibility.all', 'All conditions') }), _jsx(SegmentedControlItem, { value: "or", children: t('marketing_automation.emailStudio.visibility.any', 'Any condition') })] }), policy.rules.map((rule, index) => (_jsxs("div", { className: "space-y-1 rounded-md border border-border p-2", children: [_jsxs(Select, { value: rule.dimension, onValueChange: (dimension) => {
                                    const rules = policy.rules.slice();
                                    rules[index] = { ...rule, dimension: dimension, values: [] };
                                    onChange({ ...policy, rules });
                                }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "segment", children: t('marketing_automation.emailStudio.visibility.segment', 'Segment') }), _jsx(SelectItem, { value: "customer_groups", children: t('marketing_automation.emailStudio.visibility.groups', 'Customer group') }), _jsx(SelectItem, { value: "rfm", children: t('marketing_automation.emailStudio.visibility.rfm', 'RFM segment') }), _jsx(SelectItem, { value: "locale", children: t('marketing_automation.emailStudio.visibility.locale', 'Contact language') })] })] }), _jsxs(Select, { value: rule.operator, onValueChange: (operator) => {
                                    const rules = policy.rules.slice();
                                    rules[index] = { ...rule, operator: operator };
                                    onChange({ ...policy, rules });
                                }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "in", children: t('marketing_automation.emailStudio.visibility.in', 'is in') }), _jsx(SelectItem, { value: "not_in", children: t('marketing_automation.emailStudio.visibility.notIn', 'is not in') })] })] }), _jsx(ComboboxInput, { value: rule.values[0] ?? '', onChange: (next) => {
                                    const rules = policy.rules.slice();
                                    const current = new Set(rule.values);
                                    if (next)
                                        current.add(next);
                                    rules[index] = { ...rule, values: [...current] };
                                    onChange({ ...policy, rules });
                                }, placeholder: t('marketing_automation.emailStudio.visibility.pickValue', 'Choose a value'), suggestions: optionsFor(rule.dimension) }), _jsx("div", { className: "flex flex-wrap gap-1 text-xs", children: rule.values.map((item) => (_jsxs("button", { type: "button", className: "rounded-md border border-border px-2 py-0.5", onClick: () => {
                                        const rules = policy.rules.slice();
                                        rules[index] = { ...rule, values: rule.values.filter((value) => value !== item) };
                                        onChange({ ...policy, rules });
                                    }, children: [optionsFor(rule.dimension).find((option) => option.value === item)?.label ?? item, " \u00D7"] }, item))) }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onChange({ ...policy, rules: policy.rules.filter((_, item) => item !== index) }), children: t('marketing_automation.action.delete', 'Delete') })] }, `${rule.dimension}-${index}`))), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onChange({
                            ...policy,
                            rules: [...policy.rules, { dimension: 'locale', operator: 'in', values: locales[0] ? [locales[0].value] : [] }],
                        }), children: t('marketing_automation.emailStudio.visibility.add', 'Add condition') })] })) : null] }));
}
