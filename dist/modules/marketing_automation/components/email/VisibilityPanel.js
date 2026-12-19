'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { SwitchField } from "@open-mercato/ui/primitives/switch-field";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Input } from "@open-mercato/ui/primitives/input";
import { useT } from "@open-mercato/shared/lib/i18n/context";
const EMPTY = { enabled: false, combinator: 'and', rules: [] };
export function VisibilityPanel({ value, onChange, }) {
    const t = useT();
    const policy = value ?? EMPTY;
    return (_jsxs("div", { className: "space-y-2 rounded-md border border-border p-2", children: [_jsx(SwitchField, { checked: policy.enabled, onCheckedChange: (checked) => onChange({ ...policy, enabled: checked === true }), label: t('marketing_automation.emailStudio.visibility.title', 'Show block only if') }), policy.enabled ? (_jsxs(_Fragment, { children: [_jsxs(SegmentedControl, { value: policy.combinator, onValueChange: (combinator) => onChange({ ...policy, combinator: combinator }), children: [_jsx(SegmentedControlItem, { value: "and", children: t('marketing_automation.emailStudio.visibility.all', 'All conditions') }), _jsx(SegmentedControlItem, { value: "or", children: t('marketing_automation.emailStudio.visibility.any', 'Any condition') })] }), policy.rules.map((rule, index) => (_jsxs("div", { className: "space-y-1 rounded-md border border-border p-2", children: [_jsxs(Select, { value: rule.dimension, onValueChange: (dimension) => {
                                    const rules = policy.rules.slice();
                                    rules[index] = { ...rule, dimension: dimension };
                                    onChange({ ...policy, rules });
                                }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "segment", children: t('marketing_automation.emailStudio.visibility.segment', 'Segment') }), _jsx(SelectItem, { value: "customer_groups", children: t('marketing_automation.emailStudio.visibility.groups', 'Customer group') }), _jsx(SelectItem, { value: "rfm", children: t('marketing_automation.emailStudio.visibility.rfm', 'RFM segment') }), _jsx(SelectItem, { value: "locale", children: t('marketing_automation.emailStudio.visibility.locale', 'Contact language') })] })] }), _jsxs(Select, { value: rule.operator, onValueChange: (operator) => {
                                    const rules = policy.rules.slice();
                                    rules[index] = { ...rule, operator: operator };
                                    onChange({ ...policy, rules });
                                }, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "in", children: t('marketing_automation.emailStudio.visibility.in', 'is in') }), _jsx(SelectItem, { value: "not_in", children: t('marketing_automation.emailStudio.visibility.notIn', 'is not in') })] })] }), _jsx(Input, { value: rule.values.join(', '), onChange: (event) => {
                                    const rules = policy.rules.slice();
                                    rules[index] = { ...rule, values: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) };
                                    onChange({ ...policy, rules });
                                }, "aria-label": t('marketing_automation.emailStudio.visibility.values', 'Values') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onChange({ ...policy, rules: policy.rules.filter((_, item) => item !== index) }), children: t('marketing_automation.action.delete', 'Delete') })] }, `${rule.dimension}-${index}`))), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => onChange({
                            ...policy,
                            rules: [...policy.rules, { dimension: 'locale', operator: 'in', values: ['pl'] }],
                        }), children: t('marketing_automation.emailStudio.visibility.add', 'Add condition') })] })) : null] }));
}
