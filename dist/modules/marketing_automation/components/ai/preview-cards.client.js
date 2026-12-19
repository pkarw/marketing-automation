"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { useT } from "@open-mercato/shared/lib/i18n/context";
function CardShell({ title, badge, children, href, cta }) {
    return (_jsxs("div", { className: "rounded-lg border border-border bg-card p-3 text-sm", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium text-foreground", children: title }), _jsx(StatusBadge, { variant: "warning", children: badge })] }), children, _jsx("div", { className: "mt-3", children: _jsx(Button, { size: "sm", asChild: true, children: _jsx(Link, { href: href, children: cta }) }) })] }));
}
export function CampaignPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.campaign', 'Campaign draft'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/campaigns', cta: t('marketing_automation.aiCards.openStudio', 'Open in Studio'), children: [_jsxs("p", { className: "text-muted-foreground", children: [data.triggerLabel, " \u00B7 ", data.estimatedAudience ?? 0] }), _jsx("ol", { className: "mt-2 list-decimal pl-4", children: (data.stepsPreview ?? []).map((step) => _jsx("li", { children: step.label }, step.index)) }), data.diff && ((data.diff.added?.length ?? 0) + (data.diff.changed?.length ?? 0) + (data.diff.removed?.length ?? 0) > 0) ? (_jsxs("div", { className: "mt-2 text-xs", children: [(data.diff.added ?? []).map((line) => _jsxs("div", { children: ["+ ", line] }, line)), (data.diff.changed ?? []).map((line) => _jsxs("div", { children: ["~ ", line] }, line)), (data.diff.removed ?? []).map((line) => _jsxs("div", { children: ["- ", line] }, line))] })) : null] }));
}
export function BroadcastPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.broadcast', 'Broadcast draft'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/campaigns', cta: t('marketing_automation.aiCards.openBroadcast', 'Open in Broadcast Studio'), children: [_jsx("p", { children: data.subject }), _jsx("p", { className: "text-muted-foreground", children: data.audienceSummary })] }));
}
export function FormPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.form', 'Form draft'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/forms', cta: t('marketing_automation.aiCards.openForms', 'Open in Forms Studio'), children: [_jsxs("p", { children: [t('marketing_automation.aiCards.doi', 'Double opt-in'), ": ", data.doubleOptIn ? 'ON' : 'OFF'] }), _jsx("ul", { children: (data.fields ?? []).map((field) => _jsx("li", { children: field.label }, field.label)) })] }));
}
export function SegmentPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.segment', 'Segment draft'), badge: t('marketing_automation.aiCards.savedDraft', 'Draft saved'), href: data.reviewUrl ?? '/backend/marketing/segments', cta: t('marketing_automation.aiCards.openSegments', 'Open in Segments'), children: [(data.matchedCount ?? 0) === 0 ? _jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.aiCards.zeroMatch', '0 matching contacts — check the conditions before using this in a campaign.') }) }) : _jsx("p", { children: data.matchedCount }), _jsx("div", { className: "mt-2 flex flex-wrap gap-1", children: (data.rulePills ?? []).map((pill) => _jsx(StatusBadge, { variant: "neutral", children: pill }, pill)) })] }));
}
