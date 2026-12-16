import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { dispatchEventToCampaigns } from "../lib/dispatcher.js";
export const metadata = {
    queue: 'marketing-automation-dispatch',
    id: 'marketing_automation:dispatch',
    concurrency: 4,
};
export default async function handle(job, _ctx) {
    const container = await createRequestContainer();
    try {
        const { scope, eventId, payload } = job.payload;
        if (!scope?.tenantId || !scope?.organizationId || !eventId)
            return;
        await dispatchEventToCampaigns(container, scope, eventId, payload ?? {});
    }
    finally {
        const disposable = container;
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
