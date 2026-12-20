import type { EntityManager } from "@mikro-orm/postgresql";
import { findWithDecryption, findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingEmailTemplate, MarketingPlaybookInstall, MarketingSegment, } from "../data/entities.js";
import { exportBlueprint, validateBlueprint, type BlueprintDocument } from "./engine/blueprint.js";
import { channelReadiness, getPlaybook, listPlaybooks, renderPlaybookPreview, type PlaybookChannel, type PlaybookDefinition, type PlaybookIndustry, } from "./engine/playbooks.js";
import { checksumManifest } from "./omnichannel-credentials.js";
import type { MarketingScope } from "./v100-scope.js";
export async function loadPlaybookGallery(em: EntityManager, scope: MarketingScope, filter?: {
    industry?: PlaybookIndustry | 'all';
    goal?: string;
    channel?: PlaybookChannel | 'all';
    q?: string;
    salesChannelId?: string | null;
}) {
    const catalog = listPlaybooks(filter);
    let installs: MarketingPlaybookInstall[] = [];
    try {
        installs = await findWithDecryption(em, MarketingPlaybookInstall, { ...scope, status: 'installed' }, { orderBy: { createdAt: 'DESC' } }, scope);
    }
    catch {
        installs = [];
    }
    const installedIds = new Set(installs.filter((row) => !filter?.salesChannelId || row.salesChannelId === filter.salesChannelId).map((row) => row.playbookId));
    return {
        items: catalog.map((item) => ({
            ...item,
            installed: installedIds.has(item.id),
            channelsReady: channelReadiness(item.channels, { email: true, in_app: true }),
        })),
        installs: installs.map((row) => ({
            id: row.id,
            playbookId: row.playbookId,
            playbookVersion: row.playbookVersion,
            status: row.status,
            createdAt: row.createdAt.toISOString(),
            salesChannelId: row.salesChannelId ?? null,
        })),
    };
}
export function previewPlaybook(id: string, brandName?: string) {
    const playbook = getPlaybook(id);
    if (!playbook)
        return null;
    return { playbook, preview: renderPlaybookPreview(playbook, brandName) };
}
async function createDraftArtifacts(em: EntityManager, scope: MarketingScope, playbook: PlaybookDefinition, actor: string) {
    const campaigns: string[] = [];
    const segments: string[] = [];
    const templates: string[] = [];
    for (const segment of playbook.segments) {
        const row = em.create(MarketingSegment, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            name: `${playbook.name}: ${segment.name}`,
            slug: `${playbook.id}_${segment.key}_${Date.now().toString(36)}`.slice(0, 80),
            description: segment.rule,
            expression: { kind: 'playbook', rule: segment.rule },
        } as never);
        em.persist(row);
        segments.push(row.id);
    }
    for (const template of playbook.templates) {
        const row = em.create(MarketingEmailTemplate, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            name: `${playbook.name}: ${template.name}`,
            key: `${playbook.id}_${template.key}`.slice(0, 80),
            document: { subject: template.subject || template.name, blocks: [{ type: 'text', text: template.body }], playbookId: playbook.id },
        } as never);
        em.persist(row);
        templates.push(row.id);
    }
    for (const journey of playbook.journeys) {
        const row = em.create(MarketingCampaign, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            name: `${playbook.name}: ${journey.name}`,
            description: playbook.description,
            isEnabled: false,
            mode: 'journey',
            origin: null,
            definition: {
                trigger: { kind: 'event', eventId: 'customers.person.created' },
                steps: journey.steps.map((step) => ({ id: step.id, type: step.kind === 'email' ? 'send_email' : step.kind === 'wait' ? 'wait' : 'if_else', summary: step.summary })),
                playbookId: playbook.id,
                utmCampaign: playbook.utmCampaign,
            },
        } as never);
        em.persist(row);
        campaigns.push(row.id);
    }
    await em.flush();
    return { campaigns, segments, templates, actor };
}
export async function installPlaybook(em: EntityManager, scope: MarketingScope, input: {
    playbookId: string;
    salesChannelId?: string | null;
    actor: string;
    blueprint?: BlueprintDocument;
}) {
    const playbook = input.blueprint
        ? {
            id: `blueprint_${input.blueprint.name}`.slice(0, 80),
            industry: input.blueprint.industry,
            goal: 'blueprint',
            name: input.blueprint.name,
            description: input.blueprint.description,
            installSeconds: 40,
            channels: ['email'] as PlaybookChannel[],
            journeys: input.blueprint.journeys.map((journey) => ({
                ...journey,
                steps: journey.steps.map((step) => ({ ...step, kind: (step.kind as PlaybookDefinition['journeys'][number]['steps'][number]['kind']) })),
            })),
            segments: input.blueprint.segments,
            templates: input.blueprint.templates.map((template) => ({ ...template, channel: template.channel as PlaybookChannel })),
            utmCampaign: 'playbook_blueprint',
        } satisfies PlaybookDefinition
        : getPlaybook(input.playbookId);
    if (!playbook)
        throw new Error('Playbook not found');
    const artifacts = await createDraftArtifacts(em, scope, playbook, input.actor);
    const manifest = { ...artifacts, playbookId: playbook.id, draftFirst: true };
    const row = em.create(MarketingPlaybookInstall, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        playbookId: playbook.id,
        playbookVersion: '1.0.0',
        sourceKind: input.blueprint ? 'blueprint' : 'catalog',
        status: 'installed',
        salesChannelId: input.salesChannelId ?? null,
        installedByUserId: input.actor,
        artifactManifestJson: manifest,
        internalManifestChecksum: checksumManifest(manifest),
    });
    em.persist(row);
    await em.flush();
    return { id: row.id, playbookId: playbook.id, artifacts, createdAt: row.createdAt.toISOString() };
}
export async function previewUninstall(em: EntityManager, scope: MarketingScope, installId: string) {
    const install = await findOneWithDecryption(em, MarketingPlaybookInstall, { id: installId, ...scope }, undefined, scope);
    if (!install)
        return null;
    const manifest = (install.artifactManifestJson ?? {}) as {
        campaigns?: string[];
        segments?: string[];
        templates?: string[];
    };
    const removable: Array<{
        kind: string;
        id: string;
        name: string;
    }> = [];
    const protectedRows: Array<{
        kind: string;
        id: string;
        name: string;
        reason: string;
    }> = [];
    for (const id of manifest.campaigns ?? []) {
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id, ...scope }, undefined, scope);
        if (!campaign)
            continue;
        if (campaign.isEnabled)
            protectedRows.push({ kind: 'journey', id, name: campaign.name, reason: 'active' });
        else
            removable.push({ kind: 'journey', id, name: campaign.name });
    }
    for (const id of manifest.segments ?? []) {
        const segment = await findOneWithDecryption(em, MarketingSegment, { id, ...scope }, undefined, scope);
        if (segment)
            removable.push({ kind: 'segment', id, name: segment.name });
    }
    for (const id of manifest.templates ?? []) {
        const template = await findOneWithDecryption(em, MarketingEmailTemplate, { id, ...scope }, undefined, scope);
        if (template)
            removable.push({ kind: 'template', id, name: template.name });
    }
    return { installId, removable, protected: protectedRows };
}
export async function uninstallPlaybook(em: EntityManager, scope: MarketingScope, installId: string) {
    const preview = await previewUninstall(em, scope, installId);
    if (!preview)
        throw new Error('Install not found');
    for (const item of preview.removable) {
        if (item.kind === 'journey') {
            const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: item.id, ...scope }, undefined, scope);
            if (campaign && !campaign.isEnabled) {
                campaign.deletedAt = new Date();
                campaign.isEnabled = false;
            }
        }
    }
    const install = await findOneWithDecryption(em, MarketingPlaybookInstall, { id: installId, ...scope }, undefined, scope);
    if (install) {
        install.status = 'uninstalled';
        install.uninstalledAt = new Date();
    }
    await em.flush();
    return preview;
}
export async function exportTenantBlueprint(em: EntityManager, scope: MarketingScope, name: string, industry: BlueprintDocument['industry']) {
    const campaigns = await findWithDecryption(em, MarketingCampaign, { ...scope, deletedAt: null }, { limit: 20 }, scope);
    const segments = await findWithDecryption(em, MarketingSegment, scope, { limit: 20 }, scope);
    const templates = await findWithDecryption(em, MarketingEmailTemplate, scope, { limit: 20 }, scope);
    return exportBlueprint({
        name,
        industry,
        description: 'PII-free agency blueprint',
        journeys: campaigns.map((row, index) => ({
            key: `journey_${index + 1}`,
            name: row.name,
            steps: [{ id: 's1', kind: 'email', summary: 'Send email' }],
        })),
        segments: segments.map((row, index) => ({ key: `segment_${index + 1}`, name: row.name, rule: 'Saved audience' })),
        templates: templates.map((row, index) => ({
            key: `template_${index + 1}`,
            name: row.name,
            channel: 'email',
            subject: row.name,
            body: 'Hello, your Brand Kit template is ready.',
        })),
    });
}
export function dryRunBlueprint(raw: unknown) {
    return validateBlueprint(raw);
}
