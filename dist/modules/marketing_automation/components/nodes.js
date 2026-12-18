'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Handle, Position } from "@xyflow/react";
import { Bell, Briefcase, CheckSquare, Clock, Copy, FileText, Gift, GitBranch, GripVertical, Mail, MessageSquare, MessageSquareHeart, Plus, Radio, Webhook, Star, Tag, UserCheck, Users, Zap, AlertTriangle, CircleAlert, } from "lucide-react";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { branchSummary } from "../lib/canvas/branch-summary.js";
import { formatDuration } from "../lib/canvas/duration.js";
import { immediateTriggerCaptionKey } from "../lib/canvas/trigger-caption.js";
const ACCENT = {
    triggerEntry: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    audience: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
    send_email: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
    nps_survey: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
    wait: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    split: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
    add_points: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300',
    add_tag: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
    assign_owner: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
    issue_referral_code: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    notify: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
    send_signal: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
};
function iconFor(type) {
    switch (type) {
        case 'triggerEntry': return Zap;
        case 'audience': return Users;
        case 'send_email': return Mail;
        case 'nps_survey': return MessageSquareHeart;
        case 'wait': return Clock;
        case 'split':
        case 'if_else': return GitBranch;
        case 'wait_for_event': return Clock;
        case 'add_points': return Star;
        case 'add_tag': return Tag;
        case 'assign_owner': return UserCheck;
        case 'issue_referral_code': return Gift;
        case 'notify': return Bell;
        case 'send_signal': return Radio;
        case 'create_deal': return Briefcase;
        case 'create_task': return CheckSquare;
        case 'add_note': return FileText;
        case 'http_webhook': return Webhook;
        case 'send_sms': return MessageSquare;
        default: return Mail;
    }
}
function NodeFrame({ kind, title, summary, selected, issues, metric, stepId, width = 'w-[300px]', children, }) {
    const t = useT();
    const Icon = iconFor(kind);
    const error = issues?.some((issue) => issue.severity === 'error');
    const warning = !error && (issues?.length ?? 0) > 0;
    const border = error ? 'border-destructive' : warning ? 'border-amber-400' : selected ? 'border-primary ring-2 ring-primary' : 'border-border';
    return (_jsxs("div", { className: ['rounded-xl border bg-card text-left shadow-sm', width, border].join(' '), children: [_jsx(Handle, { type: "target", position: Position.Top, className: "!bg-muted-foreground" }), _jsxs("div", { className: "flex items-start gap-2 px-3 py-2", children: [_jsx("span", { className: ['flex h-8 w-8 shrink-0 items-center justify-center rounded-md', ACCENT[kind] ?? 'bg-muted text-foreground'].join(' '), children: _jsx(Icon, { className: "h-4 w-4" }) }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("div", { className: "truncate text-sm font-medium text-foreground", children: title }), summary ? _jsx("div", { className: "line-clamp-2 text-xs text-muted-foreground", children: summary }) : null] }), stepId ? (_jsx("button", { type: "button", draggable: true, className: "nodrag nopan cursor-grab rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground", title: t('marketing_automation.canvas.reorder', 'Drag to reorder'), onDragStart: (event) => {
                            event.stopPropagation();
                            event.dataTransfer.setData('application/x-marketing-step-id', stepId);
                            event.dataTransfer.effectAllowed = 'move';
                        }, children: _jsx(GripVertical, { className: "h-3.5 w-3.5" }) })) : null, stepId ? (_jsx("button", { type: "button", className: "rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground", title: t('marketing_automation.canvas.duplicate', 'Duplicate'), onClick: (event) => {
                            event.stopPropagation();
                            window.dispatchEvent(new CustomEvent('marketing-canvas-duplicate', { detail: stepId }));
                        }, children: _jsx(Copy, { className: "h-3.5 w-3.5" }) })) : null, error ? _jsx(CircleAlert, { className: "h-4 w-4 text-destructive" }) : null, warning ? _jsx(AlertTriangle, { className: "h-4 w-4 text-amber-500" }) : null] }), children, metric ? (_jsx("div", { className: "border-t border-border px-3 py-1.5 text-xs text-muted-foreground", children: metric })) : null, issues && issues.length > 0 ? (_jsx("div", { className: "border-t border-border px-3 py-1 text-xs text-muted-foreground", children: issues.slice(0, 2).map((issue) => t(issue.messageKey, issue.messageKey)).join(' · ') })) : null, _jsx(Handle, { type: "source", position: Position.Bottom, className: "!bg-muted-foreground" })] }));
}
export function TriggerEntryNode({ data, selected }) {
    const t = useT();
    const summary = data.lines[0]
        ?? t('marketing_automation.canvas.trigger.none', 'Add a trigger');
    const extra = data.lines.length > 1
        ? t('marketing_automation.canvas.trigger.more', '+{count} more').replace('{count}', String(data.lines.length - 1))
        : null;
    const captionKey = immediateTriggerCaptionKey(data.triggers);
    return (_jsx(NodeFrame, { kind: "triggerEntry", width: "w-[320px]", title: t('marketing_automation.canvas.node.trigger.title', 'Trigger'), summary: [summary, extra, captionKey ? t(captionKey, 'as it happens') : null].filter(Boolean).join(' · '), selected: selected, issues: data.triggers.length === 0 ? [{ nodeId: 'trigger-entry', severity: 'error', messageKey: 'marketing_automation.validation.noTriggers' }] : undefined }));
}
export function AudienceNode({ data, selected }) {
    const t = useT();
    const summary = data.isEveryone
        ? t('marketing_automation.canvas.node.audience.everyone', 'Everyone the trigger produces')
        : data.summary.slice(0, 2).join(' · ');
    const estimate = data.estimate
        ? (data.estimate.qualifier === 'exact'
            ? t('marketing_automation.canvas.node.audience.estimateExact', '{count} customers match').replace('{count}', String(data.estimate.count))
            : t('marketing_automation.canvas.node.audience.estimateAtMostShort', 'up to {count} customers').replace('{count}', String(data.estimate.count)))
        : null;
    return (_jsx(NodeFrame, { kind: "audience", width: "w-[320px]", title: t('marketing_automation.canvas.node.audience.title', 'Audience'), summary: [summary, estimate].filter(Boolean).join(' · '), selected: selected }));
}
export function StepNode({ data, selected }) {
    const t = useT();
    const title = t(data.labelKey ?? `marketing_automation.step.${data.step.type}.label`, data.step.type);
    const lane = data.laneName ? ` · ${data.laneName}` : '';
    return (_jsx(NodeFrame, { kind: data.step.type, title: `${title}${lane}`, summary: data.summary, selected: selected, issues: data.issues, metric: data.metric, stepId: data.step.id }));
}
export function SplitNode({ data, selected }) {
    const t = useT();
    const names = branchSummary(data.step.type, data.variants, (key, fallback) => t(key, fallback)).split(' / ');
    return (_jsx(NodeFrame, { kind: "split", title: t(data.labelKey ?? 'marketing_automation.step.split.label', 'A/B split'), summary: names.join(' / ') || t('marketing_automation.canvas.node.split.noVariants', 'No variants yet'), selected: selected, issues: data.issues, metric: data.metric, stepId: data.step.id }));
}
export function MergeNode() {
    return (_jsxs("div", { className: "flex h-6 w-6 items-center justify-center rounded-full border border-border bg-muted", children: [_jsx(Handle, { type: "target", position: Position.Top, className: "!bg-muted-foreground" }), _jsx(Handle, { type: "source", position: Position.Bottom, className: "!bg-muted-foreground" })] }));
}
export function SlotNode({ data }) {
    const t = useT();
    return (_jsxs("div", { className: "flex w-[300px] items-center justify-center rounded-xl border border-dashed border-border bg-card px-3 py-3 text-xs text-muted-foreground", children: [_jsx(Handle, { type: "target", position: Position.Top, className: "!bg-muted-foreground" }), _jsx(Plus, { className: "mr-1 h-3.5 w-3.5" }), data.variantKey
                ? t('marketing_automation.canvas.slot.variant', 'Add a step in this variant')
                : t('marketing_automation.canvas.slot.trunk', 'Add a step'), _jsx(Handle, { type: "source", position: Position.Bottom, className: "!bg-muted-foreground" })] }));
}
export function stepSummary(step, locale) {
    if (step.type === 'wait') {
        const minutes = typeof step.params.minutes === 'number' ? step.params.minutes : Number(step.params.minutes);
        if (!Number.isFinite(minutes))
            return null;
        return formatDuration(minutes, locale);
    }
    if (typeof step.params.subject === 'string' && step.params.subject.trim())
        return step.params.subject;
    if (typeof step.params.message === 'string' && step.params.message.trim())
        return step.params.message;
    if (typeof step.params.tag === 'string')
        return step.params.tag;
    if (typeof step.params.points === 'number')
        return `+${step.params.points}`;
    return null;
}
export const campaignNodeTypes = {
    triggerEntry: TriggerEntryNode,
    audience: AudienceNode,
    step: StepNode,
    split: SplitNode,
    merge: MergeNode,
    slot: SlotNode,
};
