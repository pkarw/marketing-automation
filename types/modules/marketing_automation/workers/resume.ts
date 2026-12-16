import type { JobContext, QueuedJob, WorkerMeta } from "@open-mercato/queue";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { resumeDueRuns } from "../lib/dispatcher.js";
import type { MarketingScope } from "../lib/scope.js";
export type MarketingResumeJobPayload = {
    scope: MarketingScope;
    runId?: string;
};
export const metadata: WorkerMeta = {
    queue: 'marketing-automation-resume',
    id: 'marketing_automation:resume',
    concurrency: 2,
};
export default async function handle(job: QueuedJob<MarketingResumeJobPayload>, _ctx: JobContext): Promise<void> {
    const container = await createRequestContainer();
    try {
        const { scope, runId } = job.payload;
        if (!scope?.tenantId || !scope?.organizationId)
            return;
        await resumeDueRuns(container, scope, runId);
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
