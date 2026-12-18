'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue, } from "@open-mercato/ui/primitives/select";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_FIELD_GROUPS, findAudienceField, isEditableRule, } from "../lib/audience/field-catalog.js";
const isGroup = (rule) => !!rule && typeof rule === 'object' && 'rules' in rule && Array.isArray(rule.rules);
const EMPTY = { operator: 'AND', rules: [] };
/**
 * Authoring an audience without knowing what a dot-path is.
 *
 * The platform's own `ConditionBuilder` edits the same expression, and it is the right component for
 * somebody who knows the data model: a free-text field path, a free-text value, and a help note advising
 * JSON for anything list-shaped. That is a programmer's interface, and the person who decides who gets an
 * email is not one.
 *
 * So: the field is picked from a grouped list, the operator reads as a phrase, and the value control is
 * whatever the field needs — a number, an amount, a count of days, or a dropdown filled from the shop's own
 * tags, categories, channels, segments and tiers.
 *
 * **The stored expression is unchanged.** This edits the same `ConditionExpression` the platform evaluates,
 * field for field and operator for operator. Nothing here is a second condition language; it is a second
 * way to write the first one, which is why a campaign authored either way still runs the same.
 *
 * A rule this editor cannot represent — a nested group, a path outside the catalogue, an operator the
 * catalogue does not offer for that field — is shown READ-ONLY and passed through untouched. Rewriting
 * somebody's audience into something the screen happens to understand would change who gets messaged, and
 * that is a worse outcome than admitting one rule needs the advanced view.
 */
export function AudienceBuilder({ value, onChange, fields, options, emptyLabel }) {
    const t = useT();
    const group = value && isGroup(value) ? value : EMPTY;
    const byGroup = React.useMemo(() => {
        const map = new Map();
        for (const field of fields) {
            const list = map.get(field.group) ?? [];
            list.push(field);
            map.set(field.group, list);
        }
        return map;
    }, [fields]);
    const replaceRule = (at, rule) => {
        const rules = group.rules.slice();
        rules[at] = rule;
        onChange({ ...group, rules });
    };
    const removeRule = (at) => {
        onChange({ ...group, rules: group.rules.filter((_, index) => index !== at) });
    };
    const addRule = () => {
        const first = fields[0];
        if (!first)
            return;
        onChange({
            ...group,
            rules: [...group.rules, { field: first.path, operator: first.operators[0], value: defaultValueFor(first) }],
        });
    };
    return (_jsxs("div", { className: "space-y-3", children: [group.rules.length > 1 ? (_jsxs("div", { className: "flex items-center gap-2 text-sm", children: [_jsx("span", { className: "text-muted-foreground", children: t('marketing_automation.audience.match', 'Match') }), _jsxs(Select, { value: group.operator === 'OR' ? 'OR' : 'AND', onValueChange: (next) => onChange({ ...group, operator: next }), children: [_jsx(SelectTrigger, { className: "w-40", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "AND", children: t('marketing_automation.audience.match.all', 'all of these') }), _jsx(SelectItem, { value: "OR", children: t('marketing_automation.audience.match.any', 'any of these') })] })] })] })) : null, group.rules.length === 0 ? (_jsx("div", { className: "rounded-md border border-dashed p-4 text-sm text-muted-foreground", children: emptyLabel ?? t('marketing_automation.audience.empty', 'Everyone the trigger produces. Add a condition to narrow it down.') })) : null, group.rules.map((rule, at) => {
                if (isGroup(rule) || !isEditableRule(rule.field, String(rule.operator))) {
                    return (_jsx(ReadOnlyRule, { rule: rule, onRemove: () => removeRule(at), label: t('marketing_automation.audience.advancedRule', 'Written in the advanced editor. Shown here so it is not lost, and edited there.'), removeLabel: t('marketing_automation.audience.remove', 'Remove') }, at));
                }
                return (_jsx(RuleRow, { rule: rule, groups: AUDIENCE_FIELD_GROUPS.filter((name) => (byGroup.get(name) ?? []).length > 0), byGroup: byGroup, options: options, onChange: (next) => replaceRule(at, next), onRemove: () => removeRule(at) }, at));
            }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: addRule, children: t('marketing_automation.audience.add', 'Add a condition') })] }));
}
function ReadOnlyRule({ rule, onRemove, label, removeLabel }) {
    return (_jsxs("div", { className: "rounded-md border border-dashed p-3", children: [_jsx("div", { className: "mb-1 text-xs text-muted-foreground", children: label }), _jsxs("div", { className: "flex items-start justify-between gap-2", children: [_jsx("code", { className: "text-xs", children: summarise(rule) }), _jsx(Button, { type: "button", variant: "ghost", size: "sm", onClick: onRemove, children: removeLabel })] })] }));
}
/** A one-line rendering of a rule this editor will not touch, so it is visible rather than merely present. */
function summarise(rule) {
    if (isGroup(rule))
        return `${rule.operator} (${rule.rules.length})`;
    const simple = rule;
    return `${simple.field} ${String(simple.operator)} ${JSON.stringify(simple.value ?? null)}`;
}
function defaultValueFor(field) {
    if (field.kind === 'number' || field.kind === 'days' || field.kind === 'money')
        return field.min ?? 0;
    return '';
}
function RuleRow({ rule, groups, byGroup, options, onChange, onRemove }) {
    const t = useT();
    const field = findAudienceField(rule.field);
    if (!field)
        return null;
    const pickField = (path) => {
        const next = findAudienceField(path);
        if (!next)
            return;
        // The operator and the value both belong to the OLD field. Carrying either across would produce a rule
        // like `tags >= 5`, which the evaluator answers false for every customer — an audience that silently
        // matches nobody.
        onChange({ field: next.path, operator: next.operators[0], value: defaultValueFor(next) });
    };
    const choices = field.optionSource ? options[field.optionSource] ?? [] : [];
    return (_jsxs("div", { className: "flex flex-wrap items-start gap-2 rounded-md border p-3", children: [_jsxs(Select, { value: field.path, onValueChange: pickField, children: [_jsx(SelectTrigger, { className: "min-w-0 flex-1 basis-56", children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: groups.map((name) => (_jsxs(SelectGroup, { children: [_jsx(SelectLabel, { children: t(`marketing_automation.audience.group.${name}`, name) }), (byGroup.get(name) ?? []).map((entry) => (_jsx(SelectItem, { value: entry.path, children: t(entry.labelKey, entry.path) }, entry.path)))] }, name))) })] }), _jsxs(Select, { value: String(rule.operator), onValueChange: (next) => onChange({ ...rule, operator: next }), children: [_jsx(SelectTrigger, { className: "min-w-0 flex-1 basis-40", children: _jsx(SelectValue, {}) }), _jsx(SelectContent, { children: field.operators.map((operator) => (_jsx(SelectItem, { value: operator, children: t(`marketing_automation.audience.operator.${field.kind}.${operator}`, operator) }, operator))) })] }), _jsxs("div", { className: "flex min-w-0 flex-1 basis-48 flex-col gap-1", children: [choices.length > 0 ? (_jsxs(Select, { value: String(rule.value ?? ''), onValueChange: (next) => onChange({ ...rule, value: next }), children: [_jsx(SelectTrigger, { className: "w-full", children: _jsx(SelectValue, { placeholder: t('marketing_automation.audience.pick', 'Choose…') }) }), _jsx(SelectContent, { children: choices.map((choice) => (_jsx(SelectItem, { value: choice.value, children: choice.label }, choice.value))) })] })) : (_jsx(Input, { className: "w-full", type: field.kind === 'text' ? 'text' : 'number', min: field.min, max: field.max, value: rule.value === null || rule.value === undefined ? '' : String(rule.value), onChange: (event) => {
                            const raw = event.target.value;
                            if (field.kind === 'text')
                                return onChange({ ...rule, value: raw });
                            // Empty stays empty rather than becoming 0: a blank box means "not filled in yet", and a zero
                            // is a condition somebody might actually have meant.
                            onChange({ ...rule, value: raw === '' ? null : Number(raw) });
                        } })), field.hintKey ? (_jsx("span", { className: "text-xs text-muted-foreground", children: t(field.hintKey, '') })) : null, field.optionSource && choices.length === 0 ? (_jsx("span", { className: "text-xs text-muted-foreground", children: t(`marketing_automation.audience.noOptions.${field.optionSource}`, 'Nothing to choose from yet.') })) : null] }), field.kind === 'days' ? (_jsx("span", { className: "self-center text-sm text-muted-foreground", children: t('marketing_automation.audience.days', 'days') })) : null, _jsx(Button, { type: "button", variant: "ghost", size: "sm", className: "ml-auto", onClick: onRemove, children: t('marketing_automation.audience.remove', 'Remove') })] }));
}
