import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { loadPlaybookGallery, previewPlaybook, previewUninstall, dryRunBlueprint } from "../lib/playbooks.js";
import { loadWhatsappConsole, previewWhatsappSend, loadWebPushConsole, listPortalMessagesAdmin } from "../lib/omnichannel.js";
import { inspectWebhookEvent } from "../lib/developers.js";
import { loadSlaConsole } from "../lib/sla-console.js";
export const marketingV1GaAiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.playbooks.list_catalog',
        description: 'Lists industry playbooks and channel readiness. Never installs a pack.',
        inputSchema: z.object({ industry: z.enum(['ecommerce', 'b2b', 'saas', 'retail', 'all']).optional() }),
        requiredFeatures: ['marketing_automation.playbooks.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadPlaybookGallery(em, scope, { industry: (input as {
                    industry?: 'ecommerce' | 'b2b' | 'saas' | 'retail' | 'all';
                }).industry ?? 'all' });
        },
    },
    {
        name: 'marketing_automation.playbooks.preview_install',
        description: 'Previews playbook journeys, segments and Brand Kit templates before install.',
        inputSchema: z.object({ playbookId: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.playbooks.view'],
        async handler(input) {
            return previewPlaybook((input as {
                playbookId: string;
            }).playbookId);
        },
    },
    {
        name: 'marketing_automation.playbooks.prepare_install',
        description: 'Prepares a draft-first playbook install card. A person must click Install as drafts.',
        inputSchema: z.object({ playbookId: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.playbooks.install'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                playbookId: string;
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:playbook_install', payload: { ...typed, reviewUrl: '/backend/marketing/playbooks', hitl: true } });
            return { status: 'awaiting_human_confirmation', ...typed, reviewUrl: '/backend/marketing/playbooks' };
        },
    },
    {
        name: 'marketing_automation.playbooks.prepare_uninstall',
        description: 'Splits removable vs protected playbook artifacts. A person must confirm uninstall.',
        inputSchema: z.object({ installId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.playbooks.uninstall'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const preview = await previewUninstall(em, scope, (input as {
                installId: string;
            }).installId);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:playbook_rollback', payload: { ...preview, reviewUrl: '/backend/marketing/playbooks', hitl: true } });
            return { status: 'awaiting_human_confirmation', preview };
        },
    },
    {
        name: 'marketing_automation.blueprints.validate_import',
        description: 'Validates a blueprint JSON for schema and zero PII without writing.',
        inputSchema: z.object({ document: z.unknown() }),
        requiredFeatures: ['marketing_automation.playbooks.view'],
        async handler(input) {
            return dryRunBlueprint((input as {
                document: unknown;
            }).document);
        },
    },
    {
        name: 'marketing_automation.whatsapp.list_hsm_templates',
        description: 'Lists synced WhatsApp HSM templates and approval status.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadWhatsappConsole(em, scope);
        },
    },
    {
        name: 'marketing_automation.whatsapp.check_24h_window',
        description: 'Checks the 24h WhatsApp service window and recommends HSM or fallback.',
        inputSchema: z.object({ windowOpen: z.boolean(), mode: z.enum(['hsm', 'session']).default('session') }),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(input, context) {
            const typed = input as {
                windowOpen: boolean;
                mode: 'hsm' | 'session';
            };
            const decision = previewWhatsappSend({ mode: typed.mode, windowOpen: typed.windowOpen, fallback: 'hsm', hsmApproved: true });
            context.uiParts?.enqueue({ componentId: 'marketing_automation:whatsapp_hsm_guard', payload: { ...decision, reviewUrl: '/backend/marketing/campaigns' } });
            return decision;
        },
    },
    {
        name: 'marketing_automation.webpush.get_health_summary',
        description: 'Returns aggregated Web Push KPIs with zero tokens or PII.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.integrations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadWebPushConsole(em, scope);
        },
    },
    {
        name: 'marketing_automation.portal_messages.preview_slot',
        description: 'Lists in-app messages for portal slots and frequency caps.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listPortalMessagesAdmin(em, scope);
        },
    },
    {
        name: 'marketing_automation.developers.inspect_webhook_event',
        description: 'Returns a webhook event contract with a 0-PII payload schema.',
        inputSchema: z.object({ eventId: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.developers.view'],
        async handler(input) {
            return inspectWebhookEvent((input as {
                eventId: string;
            }).eventId);
        },
    },
    {
        name: 'marketing_automation.sla.get_realtime_snapshot',
        description: 'Returns p50/p95/p99, queue mode and AIMD state.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.operations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const snapshot = await loadSlaConsole(em, scope);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:sla_aimd_status', payload: { ...snapshot, reviewUrl: '/backend/marketing/sla' } });
            return snapshot;
        },
    },
    {
        name: 'marketing_automation.sla.prepare_aimd_override',
        description: 'Prepares an emergency AIMD limit. A person must confirm with a reason.',
        inputSchema: z.object({ channel: z.string().min(1), ratePercent: z.number().int().min(1).max(100) }),
        requiredFeatures: ['marketing_automation.operations.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            context.uiParts?.enqueue({ componentId: 'marketing_automation:sla_aimd_status', payload: { proposal: input, reviewUrl: '/backend/marketing/sla', hitl: true } });
            return { status: 'awaiting_human_confirmation', ...(input as object), reviewUrl: '/backend/marketing/sla' };
        },
    },
];
