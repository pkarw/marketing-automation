'use client';
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@open-mercato/ui/primitives/button";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AiRevisionDiffModal } from "./AiRevisionDiffModal.js";
/**
 * Review an agent draft without publishing it.
 *
 * Approve only sets `reviewedAt`. Discard restores the previous saved version through the
 * ordinary restore route, which writes a new revision rather than erasing history.
 */
export function AiReviewBanner({ kind, id, origin, reviewedAt, current, updatedAt, onApproved, onDiscarded, }: {
    kind: 'campaign' | 'template' | 'segment';
    id: string;
    origin?: 'ai' | 'mcp' | null;
    reviewedAt?: string | null;
    current: unknown;
    updatedAt?: string | null;
    onApproved?: () => void;
    onDiscarded?: () => void;
}) {
    const t = useT();
    const params = useSearchParams();
    const asked = params?.get('review') === 'ai';
    const visible = Boolean(origin) && !reviewedAt && (asked || origin === 'ai' || origin === 'mcp');
    const [diffOpen, setDiffOpen] = React.useState(false);
    const [before, setBefore] = React.useState<unknown>(null);
    if (!visible)
        return null;
    const approve = async () => {
        try {
            await apiCallOrThrow('/api/marketing_automation/drafts/review', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ kind, id }),
            });
            flash(t('marketing_automation.ai.review.approved', 'Draft marked as reviewed. It is still not published.'), 'success');
            onApproved?.();
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    const openDiff = async () => {
        if (kind === 'campaign') {
            const list = await apiCall<{
                items?: Array<{
                    version: number;
                }>;
            }>(`/api/marketing_automation/campaigns/${id}/revisions`);
            const previous = list.ok ? list.result?.items?.[1] : null;
            if (previous) {
                const revision = await apiCall<{
                    definition?: unknown;
                }>(`/api/marketing_automation/campaigns/${id}/revisions/${previous.version}`);
                setBefore(revision.ok ? revision.result?.definition ?? null : null);
            }
            else
                setBefore(null);
        }
        else
            setBefore(null);
        setDiffOpen(true);
    };
    const discard = async () => {
        if (kind !== 'campaign') {
            flash(t('marketing_automation.ai.review.noRollback', 'There is no earlier version to restore.'), 'error');
            return;
        }
        const list = await apiCall<{
            items?: Array<{
                version: number;
            }>;
        }>(`/api/marketing_automation/campaigns/${id}/revisions`);
        const previous = list.ok ? list.result?.items?.[1] : null;
        if (!previous) {
            flash(t('marketing_automation.ai.review.noRollback', 'There is no earlier version to restore.'), 'error');
            return;
        }
        try {
            await apiCallOrThrow(`/api/marketing_automation/campaigns/${id}/revisions/${previous.version}/restore`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(updatedAt ? { updatedAt } : {}),
            });
            flash(t('marketing_automation.ai.review.discarded', 'Restored the last saved version.'), 'success');
            onDiscarded?.();
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    return (<div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted px-3 py-2">
      <span className="text-sm text-foreground">{t('marketing_automation.ai.review.banner', 'This is an unreviewed draft. Approving it does not publish it.')}</span>
      <Button type="button" size="sm" variant="outline" onClick={() => void openDiff()}>{t('marketing_automation.ai.review.diff', 'Show differences (Diff)')}</Button>
      <Button type="button" size="sm" onClick={() => void approve()}>{t('marketing_automation.ai.review.approve', 'Approve draft')}</Button>
      {kind === 'campaign' ? (<Button type="button" size="sm" variant="outline" onClick={() => void discard()}>{t('marketing_automation.ai.review.discard', 'Discard changes')}</Button>) : null}
      <AiRevisionDiffModal open={diffOpen} before={before} after={current} onClose={() => setDiffOpen(false)}/>
    </div>);
}
