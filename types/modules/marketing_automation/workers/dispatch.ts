import type { JobContext, QueuedJob, WorkerMeta } from "@open-mercato/queue";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { dispatchEventToCampaigns } from "../lib/dispatcher.js";
import type { MarketingScope } from "../lib/scope.js";
export type MarketingDispatchJobPayload = {
    scope: MarketingScope;
    eventId: string;
    payload: Record<string, unknown>;
};
export const metadata: WorkerMeta = {
    queue: 'marketing-automation-dispatch',
    id: 'marketing_automation:dispatch',
    concurrency: 4,
};
export default async function handle(job: QueuedJob<MarketingDispatchJobPayload>, _ctx: JobContext): Promise<void> {
    const container = await createRequestContainer();
    try {
        const { scope, eventId, payload } = job.payload;
        if (!scope?.tenantId || !scope?.organizationId || !eventId)
            return;
        await dispatchEventToCampaigns(container, scope, eventId, payload ?? {});
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
