"use client";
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
export default function ApprovalDetailPage({ params }: {
    params: {
        id: string;
    };
}) {
    const t = useT();
    const runMutation = useMarketingMutation('approvals');
    const id = params.id;
    const [data, setData] = React.useState<{
        approval: {
            name: string;
            status: string;
            revisionId: string;
        };
        comments: Array<{
            id: string;
            body: string;
            createdAt: string;
        }>;
        diff: {
            before: unknown;
            after: unknown;
        };
        guardrails: {
            blockers: Array<{
                id: string;
                messageKey: string;
            }>;
            warnings: Array<{
                id: string;
                messageKey: string;
            }>;
        };
    } | null>(null);
    const [comment, setComment] = React.useState('');
    const [ack, setAck] = React.useState(false);
    const [diffOpen, setDiffOpen] = React.useState(false);
    const [error, setError] = React.useState(false);
    const load = React.useCallback(async () => {
        if (!id)
            return;
        const result = await apiCall<NonNullable<typeof data>>(`/api/marketing_automation/approvals/${id}`);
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
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <MarketingSubNav items={CAMPAIGNS_TABS}/>
          {error ? <ErrorMessage label={t('marketing_automation.approvals.error', 'Could not load the approval queue.')}/> : null}
          {data ? (<>
              <SectionHeader title={data.approval.name}/>
              <StatusBadge variant="warning">{t(`marketing_automation.approvals.status.${data.approval.status}`, data.approval.status)}</StatusBadge>
              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                <div className="space-y-3 lg:col-span-2">
                  <Button variant="outline" onClick={() => setDiffOpen(true)}>{t('marketing_automation.approvals.fullScreenDiff', 'Full-screen diff')}</Button>
                  <RevisionDiffPanel before={data.diff.before} after={data.diff.after}/>
                  <AiRevisionDiffModal open={diffOpen} before={data.diff.before} after={data.diff.after} onClose={() => setDiffOpen(false)}/>
                </div>
                <div className="space-y-3">
                  <h3 className="font-medium">{t('marketing_automation.approvals.guardrails.title', 'Pre-flight guardrails')}</h3>
                  {data.guardrails.blockers.map((row) => (<Alert key={row.id} status="error"><AlertDescription>{t(row.messageKey, row.id)}</AlertDescription></Alert>))}
                  {data.guardrails.warnings.map((row) => (<Alert key={row.id} status="warning"><AlertDescription>{t(row.messageKey, row.id)}</AlertDescription></Alert>))}
                  {data.guardrails.warnings.length > 0 ? (<CheckboxField checked={ack} onCheckedChange={(value) => setAck(value === true)} label={t('marketing_automation.approvals.ackWarnings', 'I acknowledge the warnings')}/>) : null}
                  <Label htmlFor="review-comment">{t('marketing_automation.approvals.comment', 'Comment')}</Label>
                  <Textarea id="review-comment" value={comment} onChange={(event) => setComment(event.target.value)}/>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => { void approve(); }} disabled={data.guardrails.blockers.length > 0}>
                      {t('marketing_automation.approvals.approve', 'Approve revision')} #{data.approval.revisionId}
                    </Button>
                    <Button variant="outline" onClick={() => { void requestChanges(); }}>{t('marketing_automation.approvals.requestChanges', 'Request changes')}</Button>
                    <Button variant="outline" onClick={() => { void addComment(); }}>{t('marketing_automation.approvals.addComment', 'Add comment')}</Button>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {data.comments.map((row) => <li key={row.id} className="rounded border border-border p-2">{row.body}</li>)}
                  </ul>
                </div>
              </div>
            </>) : null}
        </TooltipProvider>
      </PageBody>
    </Page>);
}
