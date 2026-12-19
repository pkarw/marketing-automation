import { pauseRunsForInboundReply } from "../lib/sales-reply-pause.js";
export const metadata = {
    event: 'communication_channels.message.received',
    persistent: true,
    id: 'marketing_automation:sales-reply-pause',
};
export default async function handle(payload, ctx) {
    const em = ctx.resolve('em').fork();
    await pauseRunsForInboundReply(em, ctx, payload);
}
