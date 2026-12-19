"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { Button } from "@open-mercato/ui/primitives/button";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { Label } from "@open-mercato/ui/primitives/label";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { TooltipProvider } from "@open-mercato/ui/primitives/tooltip";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../../../components/MarketingSubNav.js";
import { AiRevisionDiffModal, RevisionDiffPanel } from "../../../../components/ai/AiRevisionDiffModal.js";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
const CAMPAIGNS_TABS = [
    { href: '/backend/marketing/campaigns', labelKey: 'marketing_automation.nav.tab.campaigns', fallback: 'All campaigns' },
    { href: '/backend/marketing/approvals', labelKey: 'marketing_automation.nav.tab.approvals', fallback: 'Approvals' },
];
export default function ApprovalDetailPage({ params }) {
    const t = useT();
    const runMutation = useMarketingMutation('approvals');
    const id = params.id;
    const [data, setData] = React.useState(null);
    const [comment, setComment] = React.useState('');
    const [ack, setAck] = React.useState(false);
    const [diffOpen, setDiffOpen] = React.useState(false);
    const [error, setError] = React.useState(false);
    const load = React.useCallback(async () => {
        if (!id)
            return;
        const result = await apiCall(`/api/marketing_automation/approvals/${id}`);
        if (!result.ok)
            setError(true);
        setData(result.result ?? null);
    }, [id]);
    React.useEffect(() => { void load(); }, [load]);
    const approve = async () => {
        await runMutation(() => apiCall(`/api/marketing_automation/approvals/${id}/approve`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ acknowledgedWarnings: ack, comment }),
        }));
        void load();
    };
    const requestChanges = async () => {
        await runMutation(() => apiCall(`/api/marketing_automation/approvals/${id}/request-changes`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ comment }),
        }));
        void load();
    };
    const addComment = async () => {
        await runMutation(() => apiCall(`/api/marketing_automation/approvals/${id}/comments`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ body: comment }),
        }));
        setComment('');
        void load();
    };
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(MarketingSubNav, { items: CAMPAIGNS_TABS }), error ? _jsx(ErrorMessage, { label: t('marketing_automation.approvals.error', 'Could not load the approval queue.') }) : null, data ? (_jsxs(_Fragment, { children: [_jsx(SectionHeader, { title: data.approval.name }), _jsx(StatusBadge, { variant: "warning", children: t(`marketing_automation.approvals.status.${data.approval.status}`, data.approval.status) }), _jsxs("div", { className: "mt-4 grid gap-4 lg:grid-cols-3", children: [_jsxs("div", { className: "space-y-3 lg:col-span-2", children: [_jsx(Button, { variant: "outline", onClick: () => setDiffOpen(true), children: t('marketing_automation.approvals.fullScreenDiff', 'Full-screen diff') }), _jsx(RevisionDiffPanel, { before: data.diff.before, after: data.diff.after }), _jsx(AiRevisionDiffModal, { open: diffOpen, before: data.diff.before, after: data.diff.after, onClose: () => setDiffOpen(false) })] }), _jsxs("div", { className: "space-y-3", children: [_jsx("h3", { className: "font-medium", children: t('marketing_automation.approvals.guardrails.title', 'Pre-flight guardrails') }), data.guardrails.blockers.map((row) => (_jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: t(row.messageKey, row.id) }) }, row.id))), data.guardrails.warnings.map((row) => (_jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t(row.messageKey, row.id) }) }, row.id))), data.guardrails.warnings.length > 0 ? (_jsx(CheckboxField, { checked: ack, onCheckedChange: (value) => setAck(value === true), label: t('marketing_automation.approvals.ackWarnings', 'I acknowledge the warnings') })) : null, _jsx(Label, { htmlFor: "review-comment", children: t('marketing_automation.approvals.comment', 'Comment') }), _jsx(Textarea, { id: "review-comment", value: comment, onChange: (event) => setComment(event.target.value) }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsxs(Button, { onClick: () => { void approve(); }, disabled: data.guardrails.blockers.length > 0, children: [t('marketing_automation.approvals.approve', 'Approve revision'), " #", data.approval.revisionId] }), _jsx(Button, { variant: "outline", onClick: () => { void requestChanges(); }, children: t('marketing_automation.approvals.requestChanges', 'Request changes') }), _jsx(Button, { variant: "outline", onClick: () => { void addComment(); }, children: t('marketing_automation.approvals.addComment', 'Add comment') })] }), _jsx("ul", { className: "space-y-2 text-sm", children: data.comments.map((row) => _jsx("li", { className: "rounded border border-border p-2", children: row.body }, row.id)) })] })] })] })) : null] }) }) }));
}
