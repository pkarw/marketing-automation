'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
export function ApprovalStatusBar({ resourceType, resourceId, }) {
    const t = useT();
    const [approval, setApproval] = React.useState(null);
    const [enterprise, setEnterprise] = React.useState(false);
    const load = React.useCallback(async () => {
        const [queue, settings] = await Promise.all([
            apiCall('/api/marketing_automation/approvals'),
            apiCall('/api/marketing_automation/settings'),
        ]);
        const match = queue.result?.approvals?.find((row) => row.resourceId === resourceId) ?? null;
        setApproval(match);
        setEnterprise(settings.result?.enterpriseReview === true);
    }, [resourceId]);
    React.useEffect(() => { void load(); }, [load]);
    const submit = async () => {
        await apiCall('/api/marketing_automation/approvals/submit', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ resourceType, resourceId }),
        });
        void load();
    };
    const status = approval?.status ?? 'draft';
    return (_jsx(TooltipProvider, { children: _jsxs("div", { className: "mb-4 flex flex-wrap items-center gap-2 rounded-md border border-border p-3", children: [_jsx(StatusBadge, { variant: status === 'approved' ? 'success' : status === 'in_review' ? 'warning' : status === 'changes_requested' ? 'error' : 'neutral', children: t(`marketing_automation.approvals.status.${status}`, status) }), status === 'draft' || status === 'changes_requested' ? (_jsx(Button, { size: "sm", onClick: () => { void submit(); }, children: t('marketing_automation.approvals.submit', 'Submit for approval') })) : null, approval ? (_jsx(Button, { size: "sm", variant: "outline", asChild: true, children: _jsx(Link, { href: `/backend/marketing/approvals/${approval.id}`, children: t('marketing_automation.approvals.openQueue', 'Open in review queue') }) })) : null, enterprise && status !== 'approved' ? (_jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx("span", { className: "text-sm text-muted-foreground", children: t('marketing_automation.approvals.publishNeedsApproval', 'Publishing needs approval of the current revision') }) }), _jsx(TooltipContent, { children: t('marketing_automation.approvals.edit_invalidates_approval', 'Editing an approved campaign returns it to Draft.') })] })) : null, status === 'changes_requested' ? (_jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.approvals.status.changes_requested', 'Changes requested') }) })) : null] }) }));
}
