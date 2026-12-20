'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { GripVertical } from "lucide-react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
const GROUPS = [
    { id: 'communication', types: ['send_email', 'nps_survey', 'notify'] },
    { id: 'logic', types: ['wait', 'split', 'if_else', 'wait_for_event'] },
    { id: 'crm', types: ['add_points', 'add_tag', 'assign_owner', 'issue_referral_code', 'send_signal'] },
];
export function StepPaletteSidebar({ steps, onInsert, }) {
    const t = useT();
    const [open, setOpen] = React.useState({ communication: true, logic: true, crm: true });
    const grouped = new Set(GROUPS.flatMap((group) => group.types));
    const rest = steps.filter((step) => !grouped.has(step.type));
    return (_jsxs("div", { className: "space-y-2", ...tourAnchorProps('marketing_automation.journey.step-palette'), children: [GROUPS.map((group) => {
                const items = steps.filter((step) => group.types.includes(step.type));
                if (items.length === 0)
                    return null;
                return (_jsxs("div", { children: [_jsx("button", { type: "button", className: "mb-1 text-xs font-medium text-muted-foreground", onClick: () => setOpen((current) => ({ ...current, [group.id]: !current[group.id] })), children: t(`marketing_automation.canvas.group.${group.id}`, group.id) }), open[group.id] ? items.map((step) => (_jsx(StepButton, { step: step, onInsert: onInsert }, step.type))) : null] }, group.id));
            }), rest.map((step) => _jsx(StepButton, { step: step, onInsert: onInsert }, step.type))] }));
}
function StepButton({ step, onInsert }) {
    const t = useT();
    return (_jsxs("div", { className: "mb-1", children: [_jsxs(Button, { type: "button", variant: "outline", className: "w-full justify-start", disabled: step.available === false, draggable: step.available !== false, onDragStart: (event) => {
                    event.dataTransfer.setData('application/x-marketing-step', step.type);
                    event.dataTransfer.effectAllowed = 'copy';
                }, onClick: () => onInsert(step.type), children: [_jsx(GripVertical, { className: "mr-1 h-3.5 w-3.5 text-muted-foreground" }), _jsx("span", { className: "truncate", children: t(step.labelKey, step.type) })] }), step.available === false && step.blockedReasonKey ? (_jsx("div", { className: "mt-1 text-xs text-muted-foreground", children: t(step.blockedReasonKey, '') })) : null] }));
}
