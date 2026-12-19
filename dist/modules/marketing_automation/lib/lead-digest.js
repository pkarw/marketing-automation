import { MarketingJobRun } from "../data/entities.js";
import { buildRepDigests, loadRoutingPool } from "./lead-routing.js";
import { digestIsWorthSending } from "./engine/lead-routing.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/** A week, as the digest's window and its interval. */
export const DIGEST_INTERVAL_DAYS = 7;
/** The job kind recorded for a digest pass, which is also how "have I sent one this week" is answered. */
export const DIGEST_JOB_KIND = 'lead_digest';
/**
 * Whether a digest is owed this week.
 *
 * Answered from the job log rather than from a flag of its own: the pass is already recorded there for the
 * operator, and a second source of truth for the same fact is a second thing to get wrong. Rows in
 * `running` count, which is what makes the log a CLAIM rather than a receipt — see the caller.
 */
export async function leadDigestIsDue(em, scope, now) {
    const since = new Date(now.getTime() - DIGEST_INTERVAL_DAYS * 86400000);
    const recent = await findWithDecryption(em, MarketingJobRun, { ...scope, kind: DIGEST_JOB_KIND, startedAt: { $gte: since } }, { limit: 1 }, scope);
    return recent.length === 0;
}
/**
 * Sends each rep their week.
 *
 * Does NOT decide whether it is due. It used to, and the caller then wrote the job row afterwards — so the
 * row that answers "already sent this week" appeared only once the sending had finished, and two overlapping
 * ticks both read "not yet" and both sent. The caller claims the week by creating the row first and runs this
 * inside that claim; `leadDigestIsDue` is the question it asks before claiming.
 */
export async function sendWeeklyLeadDigests(em, container, scope, now) {
    const since = new Date(now.getTime() - DIGEST_INTERVAL_DAYS * 86400000);
    const pool = await loadRoutingPool(container, scope);
    if (pool.length === 0)
        return { sent: 0, skipped: 0 };
    let notifications;
    try {
        notifications = container.resolve('notificationService');
    }
    catch {
        // A trimmed installation without the notifications module routes leads fine; it just cannot tell anybody.
        return { sent: 0, skipped: pool.length };
    }
    const digests = await buildRepDigests(em, scope, pool, since);
    let sent = 0;
    let skipped = 0;
    for (const digest of digests) {
        if (!digestIsWorthSending(digest)) {
            // A digest saying "no new leads" teaches people to ignore notifications.
            skipped += 1;
            continue;
        }
        await notifications.createBatch({
            type: 'marketing_automation.lead_digest',
            titleKey: 'marketing_automation.notifications.leadDigest.title',
            bodyKey: 'marketing_automation.notifications.leadDigest.body',
            titleVariables: { count: String(digest.newLeads.length) },
            bodyVariables: {
                count: String(digest.newLeads.length),
                total: String(digest.totalOwned),
                names: digest.newLeads.map((lead) => lead.displayName).join(', '),
            },
            severity: 'info',
            sourceModule: 'marketing_automation',
            linkHref: '/backend/marketing/lead-routing',
            // One per rep per week: a redelivered pass groups onto the same key rather than stacking.
            groupKey: `marketing_automation.lead_digest.${digest.userId}`,
            recipientUserIds: [digest.userId],
        }, { tenantId: scope.tenantId, organizationId: scope.organizationId });
        sent += 1;
    }
    return { sent, skipped };
}
