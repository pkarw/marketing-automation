import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { resumeDueRuns } from "../lib/dispatcher.js";
export const metadata = {
    queue: 'marketing-automation-resume',
    id: 'marketing_automation:resume',
    concurrency: 2,
};
export default async function handle(job, _ctx) {
    const container = await createRequestContainer();
    try {
        const { scope, runId } = job.payload;
        if (!scope?.tenantId || !scope?.organizationId)
            return;
        await resumeDueRuns(container, scope, runId);
    }
    finally {
        const disposable = container;
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
