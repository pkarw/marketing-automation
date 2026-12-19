"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { TooltipProvider } from "@open-mercato/ui/primitives/tooltip";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
const CAMPAIGNS_TABS = [
    { href: '/backend/marketing/campaigns', labelKey: 'marketing_automation.nav.tab.campaigns', fallback: 'All campaigns' },
    { href: '/backend/marketing/approvals', labelKey: 'marketing_automation.nav.tab.approvals', fallback: 'Approvals' },
];
export default function ApprovalsPage() {
    const t = useT();
    const [rows, setRows] = React.useState([]);
    const [status, setStatus] = React.useState('in_review');
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(false);
    React.useEffect(() => {
        setLoading(true);
        void apiCall(`/api/marketing_automation/approvals${status ? `?status=${status}` : ''}`).then((result) => {
            if (!result.ok)
                setError(true);
            setRows(result.result?.approvals ?? []);
            setLoading(false);
        });
    }, [status]);
    const columns = [
        {
            accessorKey: 'name',
            header: t('marketing_automation.approvals.col.name', 'Name'),
            cell: ({ row }) => _jsx(Link, { className: "underline", href: `/backend/marketing/approvals/${row.original.id}`, children: row.original.name }),
        },
        { accessorKey: 'resourceType', header: t('marketing_automation.approvals.col.type', 'Type') },
        { accessorKey: 'revisionId', header: t('marketing_automation.approvals.col.revision', 'Revision') },
        {
            accessorKey: 'status',
            header: t('marketing_automation.approvals.col.status', 'Status'),
            cell: ({ row }) => _jsx(StatusBadge, { variant: "warning", children: t(`marketing_automation.approvals.status.${row.original.status}`, row.original.status) }),
        },
    ];
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(BrandSwitcher, {}), _jsx(MarketingSubNav, { items: CAMPAIGNS_TABS }), _jsx(SectionHeader, { title: t('marketing_automation.approvals.queue.title', 'Approval queue') }), _jsxs("div", { className: "mb-3 w-56", children: [_jsx(Label, { children: t('marketing_automation.approvals.filterStatus', 'Status') }), _jsxs(Select, { value: status, onValueChange: setStatus, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "in_review", children: t('marketing_automation.approvals.status.in_review', 'In review') }), _jsx(SelectItem, { value: "approved", children: t('marketing_automation.approvals.status.approved', 'Approved') }), _jsx(SelectItem, { value: "changes_requested", children: t('marketing_automation.approvals.status.changes_requested', 'Changes requested') }), _jsx(SelectItem, { value: "draft", children: t('marketing_automation.approvals.status.draft', 'Draft') })] })] })] }), loading ? _jsx(Skeleton, { className: "h-32 w-full" }) : null, error ? _jsx(ErrorMessage, { label: t('marketing_automation.approvals.error', 'Could not load the approval queue.') }) : null, !loading && rows.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.approvals.empty', 'Nothing waiting for review') }) : null, rows.length > 0 ? _jsx(DataTable, { columns: columns, data: rows }) : null] }) }) }));
}
