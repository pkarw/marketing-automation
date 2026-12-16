import type { EntityManager } from "@mikro-orm/postgresql";
import type { JobContext, QueuedJob, WorkerMeta } from "@open-mercato/queue";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaignTrigger, MarketingJobRun } from "../data/entities.js";
import { dispatchEventToCampaigns } from "../lib/dispatcher.js";
import type { MarketingScope } from "../lib/scope.js";
export type MarketingSweepJobPayload = {
    scope: MarketingScope;
    campaignId?: string;
};
export const metadata: WorkerMeta = {
    queue: 'marketing-automation-sweep',
    id: 'marketing_automation:sweep',
    concurrency: 1,
};
export default async function handle(job: QueuedJob<MarketingSweepJobPayload>, _ctx: JobContext): Promise<void> {
    const container = await createRequestContainer();
    try {
        const { scope } = job.payload;
        if (!scope?.tenantId || !scope?.organizationId)
            return;
        const em = container.resolve<EntityManager>('em');
        const now = new Date();
        const jobRun = em.create(MarketingJobRun, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            kind: 'sweep',
            campaignId: job.payload.campaignId ?? null,
            startedAt: now,
            status: 'running',
        });
        await em.persist(jobRun).flush();
        try {
            const triggers = await em.find(MarketingCampaignTrigger, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                kind: 'schedule',
                ...(job.payload.campaignId ? { campaignId: job.payload.campaignId } : {}),
            });
            let evaluated = 0;
            for (const trigger of triggers) {
                trigger.lastSweptAt = now;
                evaluated += 1;
                // Mark sweep trigger heartbeat; row-source candidates enter through dispatchEventToCampaigns.
                if (trigger.sweepSource === 'customers') {
                    await dispatchEventToCampaigns(container, scope, 'marketing_automation.inbound.received', {
                        sweepSource: trigger.sweepSource,
                        campaignId: trigger.campaignId,
                    });
                }
            }
            jobRun.status = 'completed';
            jobRun.finishedAt = new Date();
            jobRun.counters = { triggersEvaluated: evaluated };
            await em.flush();
        }
        catch (error) {
            jobRun.status = 'failed';
            jobRun.finishedAt = new Date();
            jobRun.error = error instanceof Error ? error.message : String(error);
            await em.flush();
            throw error;
        }
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
