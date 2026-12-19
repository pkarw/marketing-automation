"use client";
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
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher } from "../../../components/BrandSwitcher.js";
type Row = {
    id: string;
    name: string;
    status: string;
    revisionId: string;
    submittedAt: string;
    resourceType: string;
};
const CAMPAIGNS_TABS = [
    { href: '/backend/marketing/campaigns', labelKey: 'marketing_automation.nav.tab.campaigns', fallback: 'All campaigns' },
    { href: '/backend/marketing/approvals', labelKey: 'marketing_automation.nav.tab.approvals', fallback: 'Approvals' },
];
export default function ApprovalsPage() {
    const t = useT();
    const [rows, setRows] = React.useState<Row[]>([]);
    const [status, setStatus] = React.useState('in_review');
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(false);
    React.useEffect(() => {
        setLoading(true);
        void apiCall<{
            approvals: Row[];
        }>(`/api/marketing_automation/approvals${status ? `?status=${status}` : ''}`).then((result) => {
            if (!result.ok)
                setError(true);
            setRows(result.result?.approvals ?? []);
            setLoading(false);
        });
    }, [status]);
    const columns: ColumnDef<Row>[] = [
        {
            accessorKey: 'name',
            header: t('marketing_automation.approvals.col.name', 'Name'),
            cell: ({ row }) => <Link className="underline" href={`/backend/marketing/approvals/${row.original.id}`}>{row.original.name}</Link>,
        },
        { accessorKey: 'resourceType', header: t('marketing_automation.approvals.col.type', 'Type') },
        { accessorKey: 'revisionId', header: t('marketing_automation.approvals.col.revision', 'Revision') },
        {
            accessorKey: 'status',
            header: t('marketing_automation.approvals.col.status', 'Status'),
            cell: ({ row }) => <StatusBadge variant="warning">{t(`marketing_automation.approvals.status.${row.original.status}`, row.original.status)}</StatusBadge>,
        },
    ];
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <BrandSwitcher />
          <MarketingSubNav items={CAMPAIGNS_TABS}/>
          <SectionHeader title={t('marketing_automation.approvals.queue.title', 'Approval queue')}/>
          <div className="mb-3 w-56">
            <Label>{t('marketing_automation.approvals.filterStatus', 'Status')}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="in_review">{t('marketing_automation.approvals.status.in_review', 'In review')}</SelectItem>
                <SelectItem value="approved">{t('marketing_automation.approvals.status.approved', 'Approved')}</SelectItem>
                <SelectItem value="changes_requested">{t('marketing_automation.approvals.status.changes_requested', 'Changes requested')}</SelectItem>
                <SelectItem value="draft">{t('marketing_automation.approvals.status.draft', 'Draft')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {loading ? <Skeleton className="h-32 w-full"/> : null}
          {error ? <ErrorMessage label={t('marketing_automation.approvals.error', 'Could not load the approval queue.')}/> : null}
          {!loading && rows.length === 0 ? <EmptyState title={t('marketing_automation.approvals.empty', 'Nothing waiting for review')}/> : null}
          {rows.length > 0 ? <DataTable columns={columns} data={rows}/> : null}
        </TooltipProvider>
      </PageBody>
    </Page>);
}
