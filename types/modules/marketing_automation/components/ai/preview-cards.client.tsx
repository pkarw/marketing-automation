"use client";
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import type { AiUiPartProps } from "@open-mercato/ui/ai";
type Diff = {
    added?: string[];
    changed?: string[];
    removed?: string[];
};
function CardShell({ title, badge, children, href, cta }: {
    title: string;
    badge: string;
    children: React.ReactNode;
    href: string;
    cta: string;
}) {
    return (<div className="rounded-lg border border-border bg-card p-3 text-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-medium text-foreground">{title}</div>
        <StatusBadge variant="warning">{badge}</StatusBadge>
      </div>
      {children}
      <div className="mt-3">
        <Button size="sm" asChild><Link href={href}>{cta}</Link></Button>
      </div>
    </div>);
}
export function BanditReportCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        states?: Array<{
            weights?: Record<string, number>;
            coldStart?: boolean;
        }>;
        reviewUrl?: string;
        campaignId?: string;
    };
    const href = data.reviewUrl ?? (data.campaignId ? `/backend/marketing/campaigns/${data.campaignId}/results` : '/backend/marketing/campaigns');
    return (<CardShell title={t('marketing_automation.v09.bandit.title', 'Intelligent Selection')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={href} cta={t('marketing_automation.v09.openStudio', 'Open in Studio')}>
      <p>{data.states?.[0]?.coldStart ? t('marketing_automation.v09.bandit.coldStart', 'Collecting baseline data') : t('marketing_automation.v09.bandit.active', 'Weights update on a schedule')}</p>
    </CardShell>);
}
export function DeliverabilityPlanCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        kind?: string;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.v09.deliverability.plan', 'Deliverability plan')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/deliverability'} cta={t('marketing_automation.v09.deliverability.review', 'Review in Deliverability')}>
      <p>{data.kind === 'sunset' ? t('marketing_automation.v09.sunset.tab', 'Smart Sunset') : t('marketing_automation.v09.warmup.tab', 'Domain warmup')}</p>
    </CardShell>);
}
export function AdSyncProposalCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        platform?: string;
        mode?: string;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.v09.adSync.title', 'Paid ad audiences')} badge={t('marketing_automation.v09.adSync.consentLock', 'SHA-256 + consent required')} href={data.reviewUrl ?? '/backend/marketing/ad-sync'} cta={t('marketing_automation.v09.adSync.open', 'Open ad audience sync')}>
      <p>
        {data.platform === 'meta' ? t('marketing_automation.v09.adSync.platform.meta', 'Meta Ads')
            : data.platform === 'google' ? t('marketing_automation.v09.adSync.platform.google', 'Google Ads')
                : data.platform === 'linkedin' ? t('marketing_automation.v09.adSync.platform.linkedin', 'LinkedIn Ads')
                    : data.platform === 'webhook' ? t('marketing_automation.v09.adSync.platform.webhook', 'Signed Webhook')
                        : data.platform}
        {' · '}
        {data.mode === 'suppress' ? t('marketing_automation.v09.adSync.suppress', 'Suppress') : t('marketing_automation.v09.adSync.include', 'Include')}
      </p>
    </CardShell>);
}
function HitlDiff({ diff }: {
    diff?: Diff;
}) {
    const t = useT();
    if (!diff || ((diff.added?.length ?? 0) + (diff.changed?.length ?? 0) + (diff.removed?.length ?? 0) === 0))
        return null;
    return (<div className="mt-2 rounded-md border border-border p-2 text-xs">
      <div className="mb-1 font-medium">{t('marketing_automation.aiCards.diff', 'Changes waiting for review')}</div>
      {(diff.added ?? []).map((line) => <div key={`a-${line}`}>+ {line}</div>)}
      {(diff.changed ?? []).map((line) => <div key={`c-${line}`}>~ {line}</div>)}
      {(diff.removed ?? []).map((line) => <div key={`r-${line}`}>- {line}</div>)}
    </div>);
}
export function CampaignPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        triggerLabel?: string;
        estimatedAudience?: number;
        stepsPreview?: Array<{
            index: number;
            label: string;
            type?: string;
        }>;
        serviceGuard?: boolean;
        diff?: Diff;
        reviewUrl?: string;
        brandName?: string;
        approvalStatus?: string;
    };
    const types = new Set((data.stepsPreview ?? []).map((step) => step.type ?? step.label));
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.campaign', 'Campaign draft')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/campaigns'} cta={t('marketing_automation.aiCards.openStudio', 'Open in Studio')}>
      <p className="text-muted-foreground">{data.triggerLabel} · {t('marketing_automation.aiCards.audience', 'Audience')}: {data.estimatedAudience ?? 0}</p>
      <ol className="mt-2 list-decimal pl-4">{(data.stepsPreview ?? []).map((step) => <li key={step.index}>{step.label}</li>)}</ol>
      <div className="mt-2 flex flex-wrap gap-1 text-xs">
        {types.has('issue_promotion_code') ? <StatusBadge variant="neutral">{t('marketing_automation.aiCards.coupon', '1:1 coupon')}</StatusBadge> : null}
        {types.has('send_portal_message') ? <StatusBadge variant="neutral">{t('marketing_automation.aiCards.portal', 'Portal banner')}</StatusBadge> : null}
        {types.has('notify_staff_push') ? <StatusBadge variant="neutral">{t('marketing_automation.aiCards.staffPush', 'Staff push')}</StatusBadge> : null}
        {data.serviceGuard === true ? <StatusBadge variant="warning">{t('marketing_automation.aiCards.serviceGuard', 'Service Guard on')}</StatusBadge> : null}
        {data.brandName ? <StatusBadge variant="neutral">{data.brandName}</StatusBadge> : null}
        {data.approvalStatus ? <StatusBadge variant="warning">{data.approvalStatus}</StatusBadge> : null}
      </div>
      <HitlDiff diff={data.diff}/>
    </CardShell>);
}
export function BroadcastPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        subject?: string;
        audienceSummary?: string;
        estimatedAudience?: number;
        recipientCount?: number;
        diff?: Diff;
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.broadcast', 'Broadcast draft')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/campaigns'} cta={t('marketing_automation.aiCards.openBroadcast', 'Open in Broadcast Studio')}>
      <p>{data.subject}</p>
      <p className="text-muted-foreground">{data.audienceSummary}</p>
      <p>{t('marketing_automation.aiCards.recipients', 'Recipients')}: {data.recipientCount ?? data.estimatedAudience ?? 0}</p>
      <HitlDiff diff={data.diff}/>
    </CardShell>);
}
export function FormPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        doubleOptIn?: boolean;
        fields?: Array<{
            label: string;
        }>;
        diff?: Diff;
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.form', 'Form draft')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/forms'} cta={t('marketing_automation.aiCards.openForms', 'Open in Forms Studio')}>
      <p>{t('marketing_automation.aiCards.doi', 'Double opt-in')}: {data.doubleOptIn ? 'ON' : 'OFF'}</p>
      <ul>{(data.fields ?? []).map((field) => <li key={field.label}>{field.label}</li>)}</ul>
      <HitlDiff diff={data.diff}/>
    </CardShell>);
}
export function SegmentPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        matchedCount?: number;
        totalContacts?: number;
        rulePills?: string[];
        diff?: Diff;
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.segment', 'Segment draft')} badge={t('marketing_automation.aiCards.savedDraft', 'Draft saved')} href={data.reviewUrl ?? '/backend/marketing/segments'} cta={t('marketing_automation.aiCards.openSegments', 'Open in Segments')}>
      {(data.matchedCount ?? 0) === 0 ? <Alert status="warning"><AlertDescription>{t('marketing_automation.aiCards.zeroMatch', '0 matching contacts — check the conditions before using this in a campaign.')}</AlertDescription></Alert> : <p>{t('marketing_automation.aiCards.audience', 'Audience')}: {data.matchedCount}{typeof data.totalContacts === 'number' ? ` / ${data.totalContacts}` : ''}</p>}
      <div className="mt-2 flex flex-wrap gap-1">{(data.rulePills ?? []).map((pill) => <StatusBadge key={pill} variant="neutral">{pill}</StatusBadge>)}</div>
      <HitlDiff diff={data.diff}/>
    </CardShell>);
}
export function HoldoutLiftCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        treatedPerContact?: number;
        holdoutPerContact?: number;
        test?: {
            significant?: boolean;
            pValue?: number | null;
        };
        unassigned?: {
            guestShare?: number;
        };
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.aiCards.holdoutLift', 'Holdout lift')} badge={data.test?.significant ? t('marketing_automation.experiments.lift.significant', 'Statistically significant (95%)') : t('marketing_automation.experiments.lift.collecting', 'Collecting data')} href={data.reviewUrl ?? '/backend/marketing/experiments'} cta={t('marketing_automation.aiCards.openHoldout', 'Open holdout dashboard')}>
      <p>{t('marketing_automation.experiments.treated', 'Treated')}: {data.treatedPerContact ?? '—'}</p>
      <p>{t('marketing_automation.experiments.holdout', 'Holdout')}: {data.holdoutPerContact ?? '—'}</p>
      <p>{t('marketing_automation.experiments.unassigned_bucket.title', 'Default / Unassigned')}: {Math.round((data.unassigned?.guestShare ?? 0) * 100)}%</p>
    </CardShell>);
}
export function GrowthPlanCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        title?: string;
        diagnosis?: string;
        markdown?: string;
        reviewUrl?: string;
    };
    return (<CardShell title={data.title ?? t('marketing_automation.v08.growth.plan', 'AI Growth Plan')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/growth-briefings'} cta={t('marketing_automation.v08.growth.createDrafts', 'Save as draft')}>
      <p>{data.diagnosis}</p>
      <p className="mt-2 text-xs text-muted-foreground">{t('marketing_automation.v08.growth.hitlNotice', 'Plans create drafts only. A person must approve the next step.')}</p>
    </CardShell>);
}
export function DnsDiagnosticsCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        domain?: string;
        records?: Array<{
            type: string;
            status: string;
        }>;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.v10.dns.title', 'DNS verification')} badge={data.domain ?? t('marketing_automation.v10.channels.title', 'Channels and integrations')} href={data.reviewUrl ?? '/backend/marketing/channels'} cta={t('marketing_automation.v10.openWizard', 'Open DNS wizard')}>
      {(data.records ?? []).map((record) => <div key={record.type}>{record.type}: {record.status === 'verified' ? t('marketing_automation.v10.dns.verified', 'Verified') : t('marketing_automation.v10.dns.warning', 'Warning')}</div>)}
    </CardShell>);
}
export function ConnectorHealthCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        reviewUrl?: string;
        hitl?: boolean;
    };
    return (<CardShell title={t('marketing_automation.v10.channels.title', 'Channels and integrations')} badge={data.hitl ? t('marketing_automation.v09.hitl', 'Needs a person') : t('marketing_automation.v10.status.connected', 'Active')} href={data.reviewUrl ?? '/backend/marketing/channels'} cta={t('marketing_automation.v10.openChannels', 'Open channels and integrations')}>
      {data.hitl ? <p>{t('marketing_automation.v10.hitlConfirm', 'A person must approve this change.')}</p> : null}
    </CardShell>);
}
export function SdkExtensionsSummaryCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        steps?: string[];
        blocks?: string[];
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.v10.extensions.title', 'SDK extensions')} badge={`${(data.steps?.length ?? 0) + (data.blocks?.length ?? 0)}`} href={data.reviewUrl ?? '/backend/marketing/extensions'} cta={t('marketing_automation.v10.openExtensions', 'Open SDK extensions')}>
      <p>{t('marketing_automation.v10.extensions.summary', 'Registered steps and blocks')}</p>
    </CardShell>);
}
export function ReadinessReportCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        score?: number;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.readiness.title', 'Production readiness')} badge={`${data.score ?? 0}%`} href={data.reviewUrl ?? '/backend/marketing/readiness'} cta={t('marketing_automation.readiness.open', 'Open production readiness')}>
      <p>{t('marketing_automation.readiness.hitl', 'A person must confirm any automatic fix.')}</p>
    </CardShell>);
}
export function DlqDiagnosisCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        items?: unknown[];
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.operations.dlq.title', 'Dead-letter queue')} badge={`${data.items?.length ?? 0}`} href={data.reviewUrl ?? '/backend/marketing/operations'} cta={t('marketing_automation.operations.open', 'Open operations')}>
      <p>{t('marketing_automation.operations.dlq.hitl', 'Replay runs only after a person confirms.')}</p>
    </CardShell>);
}
export function TemplateDiffProposalCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.templates.versioning.title', 'Template version history')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/email-templates'} cta={t('marketing_automation.templates.versioning.open', 'Version history')}>
      <p>{t('marketing_automation.templates.versioning.hitl', 'Restore creates a new version only after a person confirms.')}</p>
    </CardShell>);
}
export function MigrationDryRunCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        total?: number;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.migrations.title', 'Migration Studio')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/migrations'} cta={t('marketing_automation.migrations.open', 'Open Migration Studio')}>
      <p>{t('marketing_automation.migrations.subtitle', 'Safe migration from Klaviyo, Mailchimp, Brevo and HubSpot — always suppression-first.')} {data.total ?? 0}</p>
    </CardShell>);
}
export function PersonaSimulationCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        items?: Array<{
            fallback?: string;
            reasonCode?: string;
        }>;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.journeys.personas.title', 'Persona simulator')} badge={t('marketing_automation.journeys.shadow.toggle', 'Shadow-run')} href={data.reviewUrl ?? '/backend/marketing/campaigns'} cta={t('marketing_automation.journeys.personas.open', 'Persona simulator')}>
      <p>{(data.items ?? []).map((item) => item.fallback).filter(Boolean).join(' · ') || t('marketing_automation.journeys.personas.runAll', 'Run all 6 personas')}</p>
    </CardShell>);
}
export function CircuitBreakerIncidentCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        tripped?: Array<{
            name?: string;
        }>;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.deliverability.circuitBreaker.col', 'Circuit breaker')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/deliverability'} cta={t('marketing_automation.deliverability.circuitBreaker.diagnose', 'Diagnose and resume')}>
      <p>{(data.tripped ?? []).map((row) => row.name).filter(Boolean).join(', ') || t('marketing_automation.deliverability.circuitBreaker.ok', 'Active (OK)')}</p>
    </CardShell>);
}
export function ComplianceReadinessCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        score?: {
            badge?: string;
        };
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.compliance.title', 'Enterprise compliance and audit (v1.0 RC)')} badge={data.score?.badge === 'audit_ready' ? t('marketing_automation.compliance.ready', 'v1.0 Audit Ready') : t('marketing_automation.compliance.attention', 'Compliance attention needed')} href={data.reviewUrl ?? '/backend/marketing/compliance'} cta={t('marketing_automation.compliance.export', 'Export PDF / JSON report')}>
      <p>{t('marketing_automation.compliance.zeroPii', '0 PII — the evidence pack contains metadata, gate results and a SHA-256 checksum.')}</p>
    </CardShell>);
}
export function PlaybookInstallCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        playbookId?: string;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.playbooks.title', 'Playbook and blueprint gallery')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/playbooks'} cta={t('marketing_automation.playbooks.preview', 'Preview before install')}>
      <p>{data.playbookId ?? t('marketing_automation.playbooks.nav', 'Playbook gallery')}</p>
    </CardShell>);
}
export function PlaybookRollbackCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.playbooks.uninstallTitle', 'Confirm uninstall')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/playbooks'} cta={t('marketing_automation.playbooks.confirmUninstall', 'Confirm uninstall')}>
      <p>{t('marketing_automation.playbooks.willKeep', 'Protected because they were edited or activated')}</p>
    </CardShell>);
}
export function WhatsappHsmGuardCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        reason?: string;
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.channels.whatsapp.nav', 'WhatsApp Business Cloud')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/campaigns'} cta={t('marketing_automation.channels.whatsapp.openJourney', 'Open in journey editor')}>
      <p>{data.reason ?? t('marketing_automation.channels.whatsapp.guard', 'Outside the 24h window Meta requires an approved HSM template.')}</p>
    </CardShell>);
}
export function SlaAimdStatusCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        regulator?: {
            state?: string;
        };
        reviewUrl?: string;
    };
    return (<CardShell title={t('marketing_automation.sla.title', 'Throughput and latency SLA')} badge={t('marketing_automation.v09.hitl', 'Needs a person')} href={data.reviewUrl ?? '/backend/marketing/sla'} cta={t('marketing_automation.sla.nav', 'SLA console')}>
      <p>{data.regulator?.state ?? t('marketing_automation.aimd.nominal', 'Nominal')}</p>
    </CardShell>);
}
export function ApprovalReviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        id?: string;
        reviewUrl?: string;
        status?: string;
    };
    return (<CardShell title={t('marketing_automation.aiCards.approvalReview', 'Approval review')} badge={data.status ?? 'in_review'} href={data.reviewUrl ?? '/backend/marketing/approvals'} cta={t('marketing_automation.aiCards.openReviewer', 'Open in reviewer panel')}>
      <p>{t('marketing_automation.aiCards.humanApproves', 'A person must approve this revision. The assistant cannot approve or release it.')}</p>
    </CardShell>);
}
