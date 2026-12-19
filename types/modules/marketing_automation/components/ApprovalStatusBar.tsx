'use client';
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
type Approval = {
    id: string;
    status: string;
    revisionId: string;
    submittedAt: string;
};
export function ApprovalStatusBar({ resourceType, resourceId, }: {
    resourceType: 'campaign' | 'form';
    resourceId: string;
}) {
    const t = useT();
    const [approval, setApproval] = React.useState<Approval | null>(null);
    const [enterprise, setEnterprise] = React.useState(false);
    const load = React.useCallback(async () => {
        const [queue, settings] = await Promise.all([
            apiCall<{
                approvals?: Array<Approval & {
                    resourceId: string;
                }>;
            }>('/api/marketing_automation/approvals'),
            apiCall<{
                enterpriseReview?: boolean;
            }>('/api/marketing_automation/settings'),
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
    return (<TooltipProvider>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-border p-3">
        <StatusBadge variant={status === 'approved' ? 'success' : status === 'in_review' ? 'warning' : status === 'changes_requested' ? 'error' : 'neutral'}>
          {t(`marketing_automation.approvals.status.${status}`, status)}
        </StatusBadge>
        {status === 'draft' || status === 'changes_requested' ? (<Button size="sm" onClick={() => { void submit(); }}>{t('marketing_automation.approvals.submit', 'Submit for approval')}</Button>) : null}
        {approval ? (<Button size="sm" variant="outline" asChild>
            <Link href={`/backend/marketing/approvals/${approval.id}`}>{t('marketing_automation.approvals.openQueue', 'Open in review queue')}</Link>
          </Button>) : null}
        {enterprise && status !== 'approved' ? (<Tooltip>
            <TooltipTrigger asChild>
              <span className="text-sm text-muted-foreground">{t('marketing_automation.approvals.publishNeedsApproval', 'Publishing needs approval of the current revision')}</span>
            </TooltipTrigger>
            <TooltipContent>{t('marketing_automation.approvals.edit_invalidates_approval', 'Editing an approved campaign returns it to Draft.')}</TooltipContent>
          </Tooltip>) : null}
        {status === 'changes_requested' ? (<Alert status="warning"><AlertDescription>{t('marketing_automation.approvals.status.changes_requested', 'Changes requested')}</AlertDescription></Alert>) : null}
      </div>
    </TooltipProvider>);
}
