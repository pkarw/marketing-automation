'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AudienceBuilder } from "../AudienceBuilder.js";
import { CustomerPicker } from "../CustomerPicker.js";
import { fieldsForExit } from "../../lib/audience/field-catalog.js";
const CHIPS = [
    { key: 'ordered', field: 'since.orders.count', value: 1 },
    { key: 'spent', field: 'since.orders.totalGross', value: 200 },
    { key: 'days', field: 'since.days', value: 14 },
];
function chipExpression(field, value) {
    return { operator: 'AND', rules: [{ field, operator: '>=', value }] };
}
function hasDayZeroTrap(value) {
    const rules = value?.rules ?? [];
    return rules.some((rule) => {
        if (!rule || typeof rule !== 'object' || !('field' in rule))
            return false;
        const field = String(rule.field ?? '');
        const operator = String(rule.operator ?? '');
        const amount = Number(rule.value);
        return field.startsWith('since.') && operator === '>=' && amount === 0;
    });
}
export function ExitAndReentryDrawer({ open, campaignId, isEnabled, exit, reentry, fields, options, onClose, onSave, }) {
    const t = useT();
    const [draftExit, setDraftExit] = React.useState(exit);
    const [draftReentry, setDraftReentry] = React.useState(reentry);
    const [days, setDays] = React.useState(String(reentry.reentryAfterDays ?? 30));
    const [confirming, setConfirming] = React.useState(null);
    const [customerId, setCustomerId] = React.useState('');
    const ordered = fieldsForExit(fields);
    React.useEffect(() => {
        if (open) {
            setDraftExit(exit);
            setDraftReentry(reentry);
            setDays(String(reentry.reentryAfterDays ?? 30));
        }
    }, [open, exit, reentry]);
    if (!open)
        return null;
    const commit = async () => {
        const next = {
            exit: draftExit,
            reentry: draftReentry.mode === 'after_cooldown'
                ? { mode: 'after_cooldown', reentryAfterDays: Math.max(Number.parseInt(days, 10) || 1, 1) }
                : { mode: 'once' },
        };
        const changed = JSON.stringify(exit ?? null) !== JSON.stringify(next.exit);
        if (isEnabled && changed) {
            const waiting = await apiCall(`/api/marketing_automation/campaigns/${campaignId}/runs?status=waiting&pageSize=1`);
            const count = waiting.ok ? waiting.result?.total ?? 0 : 0;
            if (count > 0) {
                setConfirming(count);
                return;
            }
        }
        onSave(next);
    };
    return (_jsxs("div", { className: "fixed inset-0 z-50 flex justify-end bg-background/40", children: [_jsxs("aside", { className: "flex h-full w-[480px] max-w-full flex-col overflow-auto bg-card p-4 shadow-xl", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t('marketing_automation.exit.title', 'Exit and re-entry') }), _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: onClose, children: t('marketing_automation.composer.done', 'Done') })] }), _jsx("div", { className: "mb-2 text-sm text-foreground", children: t('marketing_automation.exit.criteria', 'Exit criteria') }), _jsx("div", { className: "mb-3 flex flex-wrap gap-1", children: CHIPS.map((chip) => (_jsx(Button, { type: "button", size: "sm", variant: "outline", onClick: () => setDraftExit(chipExpression(chip.field, chip.value)), children: t(`marketing_automation.exit.chip.${chip.key}`, `${chip.field} >= ${chip.value}`) }, chip.key))) }), _jsx(AudienceBuilder, { value: draftExit, onChange: setDraftExit, fields: ordered, options: options }), hasDayZeroTrap(draftExit) ? (_jsx("p", { className: "mt-2 rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text", children: t('marketing_automation.exit.dayZero', 'A since.* rule of >= 0 matches on the day the journey starts, so people leave immediately.') })) : null, _jsxs("div", { className: "mt-3", children: [_jsx(CustomerPicker, { value: customerId, onChange: (id) => setCustomerId(id) }), customerId ? (_jsx("p", { className: "mt-1 text-xs text-muted-foreground", children: t('marketing_automation.exit.previewNote', 'Since-fields are measured from when this person entered. Day 0 is the entry day.') })) : null] }), _jsx("div", { className: "mt-4 text-sm text-foreground", children: t('marketing_automation.exit.reentry', 'Re-entry') }), _jsxs("label", { className: "mt-2 flex items-center gap-2 text-sm", children: [_jsx("input", { type: "radio", checked: draftReentry.mode === 'once', onChange: () => setDraftReentry({ mode: 'once' }) }), t('marketing_automation.exit.never', 'Never again')] }), _jsxs("label", { className: "mt-2 flex items-center gap-2 text-sm", children: [_jsx("input", { type: "radio", checked: draftReentry.mode === 'after_cooldown', onChange: () => setDraftReentry({ mode: 'after_cooldown', reentryAfterDays: Number(days) || 30 }) }), t('marketing_automation.exit.afterDays', 'After N days')] }), draftReentry.mode === 'after_cooldown' ? (_jsxs("div", { className: "mt-2 flex gap-1", children: [[7, 30, 90].map((preset) => (_jsx(Button, { type: "button", size: "sm", variant: Number(days) === preset ? 'default' : 'outline', onClick: () => setDays(String(preset)), children: preset }, preset))), _jsx(Input, { className: "w-20", value: days, onChange: (event) => setDays(event.target.value), "aria-label": t('marketing_automation.exit.days', 'Days') })] })) : null, _jsx("p", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.exit.dedup', 'An event trigger still ignores a duplicate of the same event, even when re-entry is allowed later.') }), _jsx(Button, { type: "button", className: "mt-4", onClick: () => void commit(), children: t('marketing_automation.action.save', 'Save') })] }), confirming !== null ? (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4", children: _jsxs("div", { className: "max-w-md rounded-xl border border-border bg-card p-4", children: [_jsx("p", { className: "text-sm text-foreground", children: t('marketing_automation.exit.waitingConfirm', '{count} people are waiting in this live campaign. Saving changes who leaves next.')
                                .replace('{count}', String(confirming)) }), _jsxs("div", { className: "mt-3 flex justify-end gap-2", children: [_jsx(Button, { type: "button", variant: "outline", onClick: () => setConfirming(null), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: () => { onSave({ exit: draftExit, reentry: draftReentry.mode === 'after_cooldown' ? { mode: 'after_cooldown', reentryAfterDays: Math.max(Number.parseInt(days, 10) || 1, 1) } : { mode: 'once' } }); setConfirming(null); }, children: t('marketing_automation.action.save', 'Save') })] })] }) })) : null] }));
}
