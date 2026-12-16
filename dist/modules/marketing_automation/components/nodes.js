'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Handle, Position } from "@xyflow/react";
import { useT } from "@open-mercato/shared/lib/i18n/context";
/**
 * Node shells.
 *
 * All three share one frame so the canvas reads as one system, and none of them carries a
 * status colour: a campaign node is not a status, and the DS status tokens are reserved for
 * things that actually have one.
 */
function NodeShell({ title, subtitle, children, selected, hasSource = true, hasTarget = true, }) {
    return (_jsxs("div", { className: [
            'min-w-56 max-w-72 rounded-md border bg-card px-3 py-2 text-left shadow-sm',
            selected ? 'border-primary' : 'border-border',
        ].join(' '), children: [hasTarget ? _jsx(Handle, { type: "target", position: Position.Left, className: "!bg-muted-foreground" }) : null, _jsx("div", { className: "text-sm font-medium text-foreground", children: title }), subtitle ? _jsx("div", { className: "mt-1 text-xs text-muted-foreground", children: subtitle }) : null, children ? _jsx("div", { className: "mt-2 space-y-1", children: children }) : null, hasSource ? _jsx(Handle, { type: "source", position: Position.Right, className: "!bg-muted-foreground" }) : null] }));
}
export function TriggerNode({ data, selected }) {
    const t = useT();
    const trigger = data.trigger;
    const title = trigger.kind === 'event'
        ? t(data.labelKey ?? `marketing_automation.trigger.${trigger.eventId}.label`, trigger.eventId)
        : t(data.sourceLabelKey ?? 'marketing_automation.trigger.schedule.label', 'On a schedule');
    /**
     * A schedule says WHAT it iterates and HOW OFTEN; either alone is ambiguous on a canvas with several
     * scheduled triggers. An event says WHEN, which is the one thing the title does not already say.
     *
     * It used to print the event id — `customers.person.created` under "Customer registered", which tells
     * the author nothing they cannot already read and tells a non-technical one that they are looking at
     * something they were not meant to touch. The contrast that does carry information is the one between
     * the two kinds: an event fires as it happens, a sweep comes round every so often.
     */
    const subtitle = trigger.kind === 'event'
        ? t('marketing_automation.trigger.event.immediate', 'as it happens')
        : t('marketing_automation.trigger.schedule.every', 'every {interval}').replace('{interval}', trigger.scheduleValue);
    return _jsx(NodeShell, { title: title, subtitle: subtitle, selected: selected, hasTarget: false });
}
export function AudienceNode({ data, selected }) {
    const t = useT();
    const visible = data.summary.slice(0, 3);
    const hidden = data.summary.length - visible.length;
    return (_jsxs(NodeShell, { title: t('marketing_automation.canvas.node.audience.title', 'Audience'), subtitle: 
        // "Not configured" and "send to everyone" are indistinguishable in storage, so the node
        // says which one this is out loud rather than rendering an empty box.
        data.isEveryone
            ? t('marketing_automation.canvas.node.audience.everyone', 'Everyone the trigger produces')
            : data.logic ?? undefined, selected: selected, children: [visible.map((line) => (_jsx("div", { className: "truncate rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground", children: line }, line))), hidden > 0 ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.node.audience.moreConditions', '+{count} more').replace('{count}', String(hidden)) })) : null, data.estimate ? (_jsx("div", { className: "text-xs font-medium text-foreground", children: data.estimate.qualifier === 'exact'
                    ? t('marketing_automation.canvas.node.audience.estimateExact', '{count} customers match')
                        .replace('{count}', String(data.estimate.count))
                    : t('marketing_automation.canvas.node.audience.estimateAtMostShort', 'up to {count} customers')
                        .replace('{count}', String(data.estimate.count)) })) : null] }));
}
/** A step inside a lane says which lane, because otherwise two nodes read as the same step. */
function LaneBadge({ laneKey }) {
    const t = useT();
    if (!laneKey)
        return null;
    return (_jsx("span", { className: "ml-2 rounded-sm bg-muted px-2 py-1 text-xs font-normal text-muted-foreground", children: t('marketing_automation.canvas.node.split.variant', 'Variant {key}').replace('{key}', laneKey) }));
}
export function StepNode({ data, selected }) {
    const t = useT();
    const { step, index } = data;
    const title = (_jsxs(_Fragment, { children: [t(data.labelKey ?? `marketing_automation.step.${step.type}.label`, step.type), _jsx(LaneBadge, { laneKey: data.laneKey })] }));
    const ordinal = t('marketing_automation.canvas.node.step.ordinal', 'Step {index}').replace('{index}', String(index + 1));
    const detail = step.type === 'wait'
        ? `${String(step.params.minutes ?? '')} min`
        : typeof step.params.subject === 'string'
            ? step.params.subject
            : null;
    return (_jsx(NodeShell, { title: title, subtitle: ordinal, selected: selected, children: detail ? (_jsx("div", { className: "truncate rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground", children: detail })) : null }));
}
/**
 * The split node.
 *
 * It shows the share each lane will receive rather than the raw weights: `[3, 1]` and `[75, 25]`
 * are the same campaign, and the author is deciding a split, not a ratio.
 */
export function SplitNode({ data, selected }) {
    const t = useT();
    const title = (_jsxs(_Fragment, { children: [t(data.labelKey ?? 'marketing_automation.step.split.label', 'A/B split'), _jsx(LaneBadge, { laneKey: data.laneKey })] }));
    const ordinal = t('marketing_automation.canvas.node.step.ordinal', 'Step {index}').replace('{index}', String(data.index + 1));
    return (_jsxs(NodeShell, { title: title, subtitle: ordinal, selected: selected, children: [data.variants.length === 0 ? (_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.canvas.node.split.noVariants', 'No variants yet') })) : null, data.variants.map((variant) => (_jsxs("div", { className: "flex items-center justify-between gap-2 rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground", children: [_jsx("span", { className: "truncate", children: variant.key }), _jsxs("span", { className: "tabular-nums", children: [Math.round(variant.share * 100), "%"] })] }, variant.key)))] }));
}
export const campaignNodeTypes = {
    trigger: TriggerNode,
    audience: AudienceNode,
    step: StepNode,
    split: SplitNode,
};
