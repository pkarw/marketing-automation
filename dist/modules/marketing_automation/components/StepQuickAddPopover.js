'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
/**
 * The list a `+` on an edge opens. Picking a type inserts it at the edge's target.
 */
export function StepQuickAddPopover({ open, steps, onClose, onPick, }) {
    const t = useT();
    if (!open)
        return null;
    const groups = [
        { key: 'communication', types: ['send_email', 'nps_survey'] },
        { key: 'flow', types: ['wait', 'split'] },
        { key: 'crm', types: ['add_points', 'add_tag', 'assign_owner', 'issue_referral_code'] },
        { key: 'automation', types: ['notify', 'send_signal'] },
    ];
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-start justify-center bg-background/40 pt-24", onClick: onClose, children: _jsxs("div", { className: "w-80 rounded-xl border border-border bg-card p-3 shadow-lg", onClick: (event) => event.stopPropagation(), children: [_jsx("div", { className: "mb-2 text-sm font-medium text-foreground", children: t('marketing_automation.canvas.insert', 'Add a step here') }), _jsx("div", { className: "max-h-96 space-y-3 overflow-auto", children: groups.map((group) => {
                        const items = steps.filter((step) => group.types.includes(step.type));
                        if (items.length === 0)
                            return null;
                        return (_jsxs("div", { children: [_jsx("div", { className: "mb-1 text-xs text-muted-foreground", children: t(`marketing_automation.canvas.group.${group.key}`, group.key) }), _jsx("div", { className: "space-y-1", children: items.map((step) => (_jsx(Button, { variant: "outline", className: "w-full justify-start", disabled: step.available === false, onClick: () => onPick(step.type), children: t(step.labelKey, step.type) }, step.type))) })] }, group.key));
                    }) })] }) }));
}
