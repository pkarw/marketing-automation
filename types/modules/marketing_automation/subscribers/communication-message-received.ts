import type { EntityManager } from "@mikro-orm/postgresql";
import { pauseRunsForInboundReply } from "../lib/sales-reply-pause.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'communication_channels.message.received',
    persistent: true,
    id: 'marketing_automation:sales-reply-pause',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const em = (ctx.resolve('em') as EntityManager).fork();
    await pauseRunsForInboundReply(em, ctx as unknown as {
        resolve: <T>(name: string) => T;
    }, payload);
}
