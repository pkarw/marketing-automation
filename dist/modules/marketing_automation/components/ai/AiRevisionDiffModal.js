'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { diffCampaignGraphs } from "../../lib/ai/revision-diff.js";
export function RevisionDiffPanel({ before, after, }) {
    const t = useT();
    const lines = diffCampaignGraphs(before, after);
    return (_jsxs("div", { className: "rounded-lg border border-border p-3 text-sm", children: [_jsx("div", { className: "mb-2 font-medium", children: t('marketing_automation.ai.diff.title', 'Differences') }), lines.length === 0
                ? _jsx("p", { className: "text-muted-foreground", children: t('marketing_automation.ai.diff.empty', 'Nothing differs from the last saved version.') })
                : _jsx("ul", { className: "space-y-1", children: lines.map((line, index) => _jsx("li", { children: labelFor(t, line) }, `${line.kind}-${line.label}-${index}`)) })] }));
}
export function AiRevisionDiffModal({ open, before, after, onClose, }) {
    const t = useT();
    const [tab, setTab] = React.useState('list');
    if (!open)
        return null;
    const lines = diffCampaignGraphs(before, after);
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4", children: _jsxs("div", { className: "flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-card p-4 shadow-xl", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t('marketing_automation.ai.diff.title', 'Differences') }), _jsxs("div", { className: "flex gap-1", children: [_jsx(Button, { type: "button", size: "sm", variant: tab === 'list' ? 'default' : 'outline', onClick: () => setTab('list'), children: t('marketing_automation.ai.diff.list', 'Changes') }), _jsx(Button, { type: "button", size: "sm", variant: tab === 'json' ? 'default' : 'outline', onClick: () => setTab('json'), children: t('marketing_automation.ai.diff.json', 'JSON') })] })] }), _jsx("div", { className: "min-h-0 flex-1 overflow-auto text-sm", children: tab === 'list' ? (lines.length === 0
                        ? _jsx("p", { className: "text-muted-foreground", children: t('marketing_automation.ai.diff.empty', 'Nothing differs from the last saved version.') })
                        : _jsx("ul", { className: "space-y-1", children: lines.map((line, index) => _jsx("li", { children: labelFor(t, line) }, `${line.kind}-${line.label}-${index}`)) })) : (_jsx("pre", { className: "whitespace-pre-wrap text-xs text-foreground", children: JSON.stringify({ before, after }, null, 2) })) }), _jsx("div", { className: "mt-3 flex justify-end", children: _jsx(Button, { type: "button", variant: "outline", onClick: onClose, children: t('marketing_automation.composer.done', 'Done') }) })] }) }));
}
function labelFor(t, line) {
    const verb = t(`marketing_automation.ai.diff.kind.${line.kind}`, line.kind);
    const area = t(`marketing_automation.ai.diff.area.${line.area}`, line.area);
    return `${verb}: ${area} ${line.label}`;
}
