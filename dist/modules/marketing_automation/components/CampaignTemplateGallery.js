"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@open-mercato/ui/primitives/dialog";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
/**
 * The ready-made campaigns, shown as something an operator can read before committing to it.
 *
 * These templates already existed; they were offered through a `Select` that rendered the label and nothing
 * else, and acted on the first click. The API has always returned a description, a requirement line and the
 * step and trigger counts — the three things somebody needs in order to choose — and all three were discarded
 * by the control. Picking is also two deliberate acts here rather than one, because "start from a template"
 * creates or rewrites a campaign.
 *
 * The requirement line matters most: a birthday campaign on an installation with no birth-date field imports
 * cleanly and then never sends, which is the hardest kind of nothing to debug.
 */
export function CampaignTemplateGallery({ open, onOpenChange, onPick, busy = false }) {
    const t = useT();
    const [templates, setTemplates] = React.useState(null);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoadFailed(false);
        try {
            const result = await apiCall('/api/marketing_automation/templates');
            if (result.ok && Array.isArray(result.result?.items))
                setTemplates(result.result.items);
            else
                setLoadFailed(true);
        }
        catch {
            setLoadFailed(true);
        }
    }, []);
    React.useEffect(() => {
        if (open && templates === null)
            void load();
    }, [open, templates, load]);
    return (_jsx(Dialog, { open: open, onOpenChange: onOpenChange, children: _jsxs(DialogContent, { className: "max-w-3xl", children: [_jsxs(DialogHeader, { children: [_jsx(DialogTitle, { children: t('marketing_automation.templates.galleryTitle', 'Start from a ready campaign') }), _jsx(DialogDescription, { children: t('marketing_automation.templates.galleryDescription', 'Each one arrives disabled, with copy you are expected to rewrite. Nothing sends until you enable it.') })] }), loadFailed ? (_jsx(ErrorMessage, { label: t('marketing_automation.templates.loadFailed', 'Could not load the ready campaigns.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })) })) : templates === null ? (_jsx(LoadingMessage, { label: t('marketing_automation.templates.loading', 'Loading ready campaigns…') })) : (_jsx("div", { className: "grid gap-3 sm:grid-cols-2", children: templates.map((template) => (_jsxs("div", { className: "flex flex-col gap-2 rounded-md border border-border bg-card p-3", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t(template.labelKey, template.id) }), _jsx("div", { className: "flex-1 text-xs leading-relaxed text-muted-foreground", children: t(template.descriptionKey, '') }), _jsx("div", { className: "text-xs text-muted-foreground", children: t(template.requiresKey, '') }), _jsxs("div", { className: "flex flex-wrap items-center gap-1", children: [_jsx(Badge, { variant: "muted", className: "text-xs tabular-nums", children: t('marketing_automation.templates.stepCount', '{count} steps').replace('{count}', String(template.stepCount)) }), _jsx(Badge, { variant: "muted", className: "text-xs tabular-nums", children: t('marketing_automation.templates.triggerCount', '{count} triggers').replace('{count}', String(template.triggerCount)) })] }), _jsx(Button, { type: "button", size: "sm", className: "w-full", disabled: busy, onClick: () => onPick(template), children: t('marketing_automation.templates.use', 'Use this one') })] }, template.id))) }))] }) }));
}
