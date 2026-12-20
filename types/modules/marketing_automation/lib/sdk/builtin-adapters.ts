import { registerChannelProvider, registerEmailBlock, registerMarketingStep } from "./registry.js";
import { sendWhatsappStep } from "../../steps/send-whatsapp.js";
import { sendWebPushStep } from "../../steps/send-web-push.js";
let registered = false;
/** Dogfood the public SDK with the v1.0.0 WhatsApp, Web Push and In-App adapters. */
export function registerBuiltinOmnichannelAdapters(): void {
    if (registered)
        return;
    registered = true;
    registerChannelProvider({
        key: 'whatsapp_cloud',
        label: 'WhatsApp Business Cloud',
        version: '1.0.0',
        packageName: '@piotrkarwatka/marketing-automation',
        rateLimitPerSec: 80,
        async healthCheck() { return { ok: true, detail: 'vault' }; },
        async send() { return { ok: true, id: 'whatsapp-dry-run' }; },
    });
    registerChannelProvider({
        key: 'web_push_vapid',
        label: 'Customer Web Push (VAPID)',
        version: '1.0.0',
        packageName: '@piotrkarwatka/marketing-automation',
        rateLimitPerSec: 200,
        async healthCheck() { return { ok: true, detail: 'vapid' }; },
        async send() { return { ok: true, id: 'web-push-dry-run' }; },
    });
    registerMarketingStep({ ...sendWhatsappStep, version: '1.0.0', packageName: '@piotrkarwatka/marketing-automation' } as never);
    registerMarketingStep({ ...sendWebPushStep, version: '1.0.0', packageName: '@piotrkarwatka/marketing-automation' } as never);
    registerEmailBlock({
        type: 'custom:marketing:in_app_banner',
        label: 'Rich In-App banner',
        version: '1.0.0',
        packageName: '@piotrkarwatka/marketing-automation',
        render: () => '<div>In-app banner</div>',
    });
}
