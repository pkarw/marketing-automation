import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { listChannelProviders, testChannelProvider, runDnsCheckForProvider } from "../lib/integrations/providers.js";
import { listEcosystemConnectors, sendEcosystemTest, buildBlueprint } from "../lib/integrations/ecosystem.js";
import { loadAnalyticsConfig, testAnalyticsBridge } from "../lib/integrations/analytics.js";
import { isEmailProvider } from "../lib/integrations/catalog.js";
import { getRegistryErrors, listRegisteredChannelProviders, listRegisteredEmailBlocks, listRegisteredSegmentSources, listRegisteredSteps, } from "../lib/sdk/registry.js";
export const marketingV100AiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.list_channel_providers',
        description: 'Lists email and SMS providers, adapter source, DNS status and masked keys. Never returns a raw secret.',
        inputSchema: z.object({ salesChannelId: z.string().uuid().optional() }),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                salesChannelId?: string;
            };
            const providers = await listChannelProviders(em, scope, typed.salesChannelId);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:connector_health_card', payload: { providers, reviewUrl: '/backend/marketing/channels' } });
            return { providers };
        },
    },
    {
        name: 'marketing_automation.check_domain_dns',
        description: 'Checks SPF, DKIM and DMARC for a sending domain. Read-only.',
        inputSchema: z.object({ domain: z.string().min(3), provider: z.string() }),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                domain: string;
                provider: string;
            };
            if (!isEmailProvider(typed.provider))
                return { error: 'email_provider_required' };
            const result = await runDnsCheckForProvider(em, scope, typed.provider, typed.domain);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:dns_diagnostics_card', payload: { ...result, reviewUrl: '/backend/marketing/channels' } });
            return result;
        },
    },
    {
        name: 'marketing_automation.test_channel_connection',
        description: 'Runs a provider health check without changing the default sender.',
        inputSchema: z.object({ providerKey: z.string() }),
        requiredFeatures: ['marketing_automation.integrations.manage'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return testChannelProvider(em, scope, (input as {
                providerKey: string;
            }).providerKey);
        },
    },
    {
        name: 'marketing_automation.propose_default_channel_switch',
        description: 'Proposes switching the default email or SMS provider. A person must confirm on the Channels screen.',
        inputSchema: z.object({ providerKey: z.string(), channelType: z.enum(['email', 'sms']) }),
        requiredFeatures: ['marketing_automation.integrations.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                providerKey: string;
                channelType: 'email' | 'sms';
            };
            context.uiParts?.enqueue({
                componentId: 'marketing_automation:connector_health_card',
                payload: { proposal: typed, reviewUrl: '/backend/marketing/channels', hitl: true },
            });
            return { status: 'awaiting_human_confirmation', ...typed, reviewUrl: '/backend/marketing/channels' };
        },
    },
    {
        name: 'marketing_automation.list_ecosystem_connectors',
        description: 'Lists Slack, Teams and automation webhook status plus 24h delivery stats. Secrets stay masked.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listEcosystemConnectors(em, scope);
        },
    },
    {
        name: 'marketing_automation.generate_automation_blueprint',
        description: 'Generates an n8n or Make JSON blueprint for selected Marketing Automation events.',
        inputSchema: z.object({ platform: z.enum(['n8n', 'make', 'zapier']), inboundUrl: z.string().url().optional(), events: z.array(z.string()).optional() }),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(input) {
            const typed = input as {
                platform: 'n8n' | 'make' | 'zapier';
                inboundUrl?: string;
                events?: string[];
            };
            return buildBlueprint(typed.platform, typed.inboundUrl ?? 'https://example.invalid/inbound', typed.events ?? ['lead_captured']);
        },
    },
    {
        name: 'marketing_automation.probe_ecosystem_webhook',
        description: 'Sends a signed test event to a configured Slack, Teams or automation webhook and returns HTTP status.',
        inputSchema: z.object({ connectorId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.integrations.manage'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return sendEcosystemTest(em, scope, (input as {
                connectorId: string;
            }).connectorId);
        },
    },
    {
        name: 'marketing_automation.list_sdk_extensions',
        description: 'Lists registered SDK steps, blocks, channels and segment sources, including validation errors.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.extensions.view'],
        async handler(_input, context) {
            const payload = {
                steps: listRegisteredSteps().map((step) => step.type),
                blocks: listRegisteredEmailBlocks().map((block) => block.type),
                channels: listRegisteredChannelProviders().map((channel) => channel.key),
                segments: listRegisteredSegmentSources().map((source) => source.namespace),
                errors: getRegistryErrors(),
                reviewUrl: '/backend/marketing/extensions',
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:sdk_extensions_summary', payload });
            return payload;
        },
    },
    {
        name: 'marketing_automation.get_analytics_utm_config',
        description: 'Reads Global UTM settings and GA4/PostHog connection status without API keys.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadAnalyticsConfig(em, scope);
        },
    },
    {
        name: 'marketing_automation.propose_utm_config',
        description: 'Proposes a Global UTM template with a rendered preview URL. A person must save it.',
        inputSchema: z.object({
            source: z.string().optional(),
            medium: z.string().optional(),
            campaign: z.string().optional(),
        }),
        requiredFeatures: ['marketing_automation.integrations.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            context.uiParts?.enqueue({
                componentId: 'marketing_automation:connector_health_card',
                payload: { utmProposal: input, reviewUrl: '/backend/marketing/analytics-integrations', hitl: true },
            });
            return { status: 'awaiting_human_confirmation', proposal: input, reviewUrl: '/backend/marketing/analytics-integrations' };
        },
    },
    {
        name: 'marketing_automation.test_analytics_bridge',
        description: 'Sends one test event to GA4 or PostHog and returns the HTTP status.',
        inputSchema: z.object({ bridge: z.enum(['ga4', 'posthog']) }),
        requiredFeatures: ['marketing_automation.integrations.manage'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return testAnalyticsBridge(em, scope, (input as {
                bridge: 'ga4' | 'posthog';
            }).bridge);
        },
    },
];
