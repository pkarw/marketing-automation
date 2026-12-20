"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { useT } from "@open-mercato/shared/lib/i18n/context";
function CardShell({ title, badge, children, href, cta }) {
    return (_jsxs("div", { className: "rounded-lg border border-border bg-card p-3 text-sm", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("div", { className: "font-medium text-foreground", children: title }), _jsx(StatusBadge, { variant: "warning", children: badge })] }), children, _jsx("div", { className: "mt-3", children: _jsx(Button, { size: "sm", asChild: true, children: _jsx(Link, { href: href, children: cta }) }) })] }));
}
export function BanditReportCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    const href = data.reviewUrl ?? (data.campaignId ? `/backend/marketing/campaigns/${data.campaignId}/results` : '/backend/marketing/campaigns');
    return (_jsx(CardShell, { title: t('marketing_automation.v09.bandit.title', 'Intelligent Selection'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: href, cta: t('marketing_automation.v09.openStudio', 'Open in Studio'), children: _jsx("p", { children: data.states?.[0]?.coldStart ? t('marketing_automation.v09.bandit.coldStart', 'Collecting baseline data') : t('marketing_automation.v09.bandit.active', 'Weights update on a schedule') }) }));
}
export function DeliverabilityPlanCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.v09.deliverability.plan', 'Deliverability plan'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/deliverability', cta: t('marketing_automation.v09.deliverability.review', 'Review in Deliverability'), children: _jsx("p", { children: data.kind === 'sunset' ? t('marketing_automation.v09.sunset.tab', 'Smart Sunset') : t('marketing_automation.v09.warmup.tab', 'Domain warmup') }) }));
}
export function AdSyncProposalCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.v09.adSync.title', 'Paid ad audiences'), badge: t('marketing_automation.v09.adSync.consentLock', 'SHA-256 + consent required'), href: data.reviewUrl ?? '/backend/marketing/ad-sync', cta: t('marketing_automation.v09.adSync.open', 'Open ad audience sync'), children: _jsxs("p", { children: [data.platform === 'meta' ? t('marketing_automation.v09.adSync.platform.meta', 'Meta Ads')
                    : data.platform === 'google' ? t('marketing_automation.v09.adSync.platform.google', 'Google Ads')
                        : data.platform === 'linkedin' ? t('marketing_automation.v09.adSync.platform.linkedin', 'LinkedIn Ads')
                            : data.platform === 'webhook' ? t('marketing_automation.v09.adSync.platform.webhook', 'Signed Webhook')
                                : data.platform, ' · ', data.mode === 'suppress' ? t('marketing_automation.v09.adSync.suppress', 'Suppress') : t('marketing_automation.v09.adSync.include', 'Include')] }) }));
}
function HitlDiff({ diff }) {
    const t = useT();
    if (!diff || ((diff.added?.length ?? 0) + (diff.changed?.length ?? 0) + (diff.removed?.length ?? 0) === 0))
        return null;
    return (_jsxs("div", { className: "mt-2 rounded-md border border-border p-2 text-xs", children: [_jsx("div", { className: "mb-1 font-medium", children: t('marketing_automation.aiCards.diff', 'Changes waiting for review') }), (diff.added ?? []).map((line) => _jsxs("div", { children: ["+ ", line] }, `a-${line}`)), (diff.changed ?? []).map((line) => _jsxs("div", { children: ["~ ", line] }, `c-${line}`)), (diff.removed ?? []).map((line) => _jsxs("div", { children: ["- ", line] }, `r-${line}`))] }));
}
export function CampaignPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    const types = new Set((data.stepsPreview ?? []).map((step) => step.type ?? step.label));
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.campaign', 'Campaign draft'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/campaigns', cta: t('marketing_automation.aiCards.openStudio', 'Open in Studio'), children: [_jsxs("p", { className: "text-muted-foreground", children: [data.triggerLabel, " \u00B7 ", t('marketing_automation.aiCards.audience', 'Audience'), ": ", data.estimatedAudience ?? 0] }), _jsx("ol", { className: "mt-2 list-decimal pl-4", children: (data.stepsPreview ?? []).map((step) => _jsx("li", { children: step.label }, step.index)) }), _jsxs("div", { className: "mt-2 flex flex-wrap gap-1 text-xs", children: [types.has('issue_promotion_code') ? _jsx(StatusBadge, { variant: "neutral", children: t('marketing_automation.aiCards.coupon', '1:1 coupon') }) : null, types.has('send_portal_message') ? _jsx(StatusBadge, { variant: "neutral", children: t('marketing_automation.aiCards.portal', 'Portal banner') }) : null, types.has('notify_staff_push') ? _jsx(StatusBadge, { variant: "neutral", children: t('marketing_automation.aiCards.staffPush', 'Staff push') }) : null, data.serviceGuard === true ? _jsx(StatusBadge, { variant: "warning", children: t('marketing_automation.aiCards.serviceGuard', 'Service Guard on') }) : null, data.brandName ? _jsx(StatusBadge, { variant: "neutral", children: data.brandName }) : null, data.approvalStatus ? _jsx(StatusBadge, { variant: "warning", children: data.approvalStatus }) : null] }), _jsx(HitlDiff, { diff: data.diff })] }));
}
export function BroadcastPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.broadcast', 'Broadcast draft'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/campaigns', cta: t('marketing_automation.aiCards.openBroadcast', 'Open in Broadcast Studio'), children: [_jsx("p", { children: data.subject }), _jsx("p", { className: "text-muted-foreground", children: data.audienceSummary }), _jsxs("p", { children: [t('marketing_automation.aiCards.recipients', 'Recipients'), ": ", data.recipientCount ?? data.estimatedAudience ?? 0] }), _jsx(HitlDiff, { diff: data.diff })] }));
}
export function FormPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.form', 'Form draft'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/forms', cta: t('marketing_automation.aiCards.openForms', 'Open in Forms Studio'), children: [_jsxs("p", { children: [t('marketing_automation.aiCards.doi', 'Double opt-in'), ": ", data.doubleOptIn ? 'ON' : 'OFF'] }), _jsx("ul", { children: (data.fields ?? []).map((field) => _jsx("li", { children: field.label }, field.label)) }), _jsx(HitlDiff, { diff: data.diff })] }));
}
export function SegmentPreviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.name ?? t('marketing_automation.aiCards.segment', 'Segment draft'), badge: t('marketing_automation.aiCards.savedDraft', 'Draft saved'), href: data.reviewUrl ?? '/backend/marketing/segments', cta: t('marketing_automation.aiCards.openSegments', 'Open in Segments'), children: [(data.matchedCount ?? 0) === 0 ? _jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.aiCards.zeroMatch', '0 matching contacts — check the conditions before using this in a campaign.') }) }) : _jsxs("p", { children: [t('marketing_automation.aiCards.audience', 'Audience'), ": ", data.matchedCount, typeof data.totalContacts === 'number' ? ` / ${data.totalContacts}` : ''] }), _jsx("div", { className: "mt-2 flex flex-wrap gap-1", children: (data.rulePills ?? []).map((pill) => _jsx(StatusBadge, { variant: "neutral", children: pill }, pill)) }), _jsx(HitlDiff, { diff: data.diff })] }));
}
export function HoldoutLiftCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: t('marketing_automation.aiCards.holdoutLift', 'Holdout lift'), badge: data.test?.significant ? t('marketing_automation.experiments.lift.significant', 'Statistically significant (95%)') : t('marketing_automation.experiments.lift.collecting', 'Collecting data'), href: data.reviewUrl ?? '/backend/marketing/experiments', cta: t('marketing_automation.aiCards.openHoldout', 'Open holdout dashboard'), children: [_jsxs("p", { children: [t('marketing_automation.experiments.treated', 'Treated'), ": ", data.treatedPerContact ?? '—'] }), _jsxs("p", { children: [t('marketing_automation.experiments.holdout', 'Holdout'), ": ", data.holdoutPerContact ?? '—'] }), _jsxs("p", { children: [t('marketing_automation.experiments.unassigned_bucket.title', 'Default / Unassigned'), ": ", Math.round((data.unassigned?.guestShare ?? 0) * 100), "%"] })] }));
}
export function GrowthPlanCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsxs(CardShell, { title: data.title ?? t('marketing_automation.v08.growth.plan', 'AI Growth Plan'), badge: t('marketing_automation.aiCards.draft', 'Draft — a person must enable'), href: data.reviewUrl ?? '/backend/marketing/growth-briefings', cta: t('marketing_automation.v08.growth.createDrafts', 'Save as draft'), children: [_jsx("p", { children: data.diagnosis }), _jsx("p", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.v08.growth.hitlNotice', 'Plans create drafts only. A person must approve the next step.') })] }));
}
export function DnsDiagnosticsCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.v10.dns.title', 'DNS verification'), badge: data.domain ?? t('marketing_automation.v10.channels.title', 'Channels and integrations'), href: data.reviewUrl ?? '/backend/marketing/channels', cta: t('marketing_automation.v10.openWizard', 'Open DNS wizard'), children: (data.records ?? []).map((record) => _jsxs("div", { children: [record.type, ": ", record.status === 'verified' ? t('marketing_automation.v10.dns.verified', 'Verified') : t('marketing_automation.v10.dns.warning', 'Warning')] }, record.type)) }));
}
export function ConnectorHealthCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.v10.channels.title', 'Channels and integrations'), badge: data.hitl ? t('marketing_automation.v09.hitl', 'Needs a person') : t('marketing_automation.v10.status.connected', 'Active'), href: data.reviewUrl ?? '/backend/marketing/channels', cta: t('marketing_automation.v10.openChannels', 'Open channels and integrations'), children: data.hitl ? _jsx("p", { children: t('marketing_automation.v10.hitlConfirm', 'A person must approve this change.') }) : null }));
}
export function SdkExtensionsSummaryCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.v10.extensions.title', 'SDK extensions'), badge: `${(data.steps?.length ?? 0) + (data.blocks?.length ?? 0)}`, href: data.reviewUrl ?? '/backend/marketing/extensions', cta: t('marketing_automation.v10.openExtensions', 'Open SDK extensions'), children: _jsx("p", { children: t('marketing_automation.v10.extensions.summary', 'Registered steps and blocks') }) }));
}
export function ReadinessReportCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.readiness.title', 'Production readiness'), badge: `${data.score ?? 0}%`, href: data.reviewUrl ?? '/backend/marketing/readiness', cta: t('marketing_automation.readiness.open', 'Open production readiness'), children: _jsx("p", { children: t('marketing_automation.readiness.hitl', 'A person must confirm any automatic fix.') }) }));
}
export function DlqDiagnosisCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.operations.dlq.title', 'Dead-letter queue'), badge: `${data.items?.length ?? 0}`, href: data.reviewUrl ?? '/backend/marketing/operations', cta: t('marketing_automation.operations.open', 'Open operations'), children: _jsx("p", { children: t('marketing_automation.operations.dlq.hitl', 'Replay runs only after a person confirms.') }) }));
}
export function TemplateDiffProposalCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.templates.versioning.title', 'Template version history'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/email-templates', cta: t('marketing_automation.templates.versioning.open', 'Version history'), children: _jsx("p", { children: t('marketing_automation.templates.versioning.hitl', 'Restore creates a new version only after a person confirms.') }) }));
}
export function MigrationDryRunCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.migrations.title', 'Migration Studio'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/migrations', cta: t('marketing_automation.migrations.open', 'Open Migration Studio'), children: _jsxs("p", { children: [t('marketing_automation.migrations.subtitle', 'Safe migration from Klaviyo, Mailchimp, Brevo and HubSpot — always suppression-first.'), " ", data.total ?? 0] }) }));
}
export function PersonaSimulationCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.journeys.personas.title', 'Persona simulator'), badge: t('marketing_automation.journeys.shadow.toggle', 'Shadow-run'), href: data.reviewUrl ?? '/backend/marketing/campaigns', cta: t('marketing_automation.journeys.personas.open', 'Persona simulator'), children: _jsx("p", { children: (data.items ?? []).map((item) => item.fallback).filter(Boolean).join(' · ') || t('marketing_automation.journeys.personas.runAll', 'Run all 6 personas') }) }));
}
export function CircuitBreakerIncidentCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.deliverability.circuitBreaker.col', 'Circuit breaker'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/deliverability', cta: t('marketing_automation.deliverability.circuitBreaker.diagnose', 'Diagnose and resume'), children: _jsx("p", { children: (data.tripped ?? []).map((row) => row.name).filter(Boolean).join(', ') || t('marketing_automation.deliverability.circuitBreaker.ok', 'Active (OK)') }) }));
}
export function ComplianceReadinessCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.compliance.title', 'Enterprise compliance and audit (v1.0 RC)'), badge: data.score?.badge === 'audit_ready' ? t('marketing_automation.compliance.ready', 'v1.0 Audit Ready') : t('marketing_automation.compliance.attention', 'Compliance attention needed'), href: data.reviewUrl ?? '/backend/marketing/compliance', cta: t('marketing_automation.compliance.export', 'Export PDF / JSON report'), children: _jsx("p", { children: t('marketing_automation.compliance.zeroPii', '0 PII — the evidence pack contains metadata, gate results and a SHA-256 checksum.') }) }));
}
export function PlaybookInstallCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.playbooks.title', 'Playbook and blueprint gallery'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/playbooks', cta: t('marketing_automation.playbooks.preview', 'Preview before install'), children: _jsx("p", { children: data.playbookId ?? t('marketing_automation.playbooks.nav', 'Playbook gallery') }) }));
}
export function PlaybookRollbackCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.playbooks.uninstallTitle', 'Confirm uninstall'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/playbooks', cta: t('marketing_automation.playbooks.confirmUninstall', 'Confirm uninstall'), children: _jsx("p", { children: t('marketing_automation.playbooks.willKeep', 'Protected because they were edited or activated') }) }));
}
export function WhatsappHsmGuardCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.channels.whatsapp.nav', 'WhatsApp Business Cloud'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/campaigns', cta: t('marketing_automation.channels.whatsapp.openJourney', 'Open in journey editor'), children: _jsx("p", { children: data.reason ?? t('marketing_automation.channels.whatsapp.guard', 'Outside the 24h window Meta requires an approved HSM template.') }) }));
}
export function SlaAimdStatusCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.sla.title', 'Throughput and latency SLA'), badge: t('marketing_automation.v09.hitl', 'Needs a person'), href: data.reviewUrl ?? '/backend/marketing/sla', cta: t('marketing_automation.sla.nav', 'SLA console'), children: _jsx("p", { children: data.regulator?.state ?? t('marketing_automation.aimd.nominal', 'Nominal') }) }));
}
export function ApprovalReviewCard({ payload }) {
    const t = useT();
    const data = (payload ?? {});
    return (_jsx(CardShell, { title: t('marketing_automation.aiCards.approvalReview', 'Approval review'), badge: data.status ?? 'in_review', href: data.reviewUrl ?? '/backend/marketing/approvals', cta: t('marketing_automation.aiCards.openReviewer', 'Open in reviewer panel'), children: _jsx("p", { children: t('marketing_automation.aiCards.humanApproves', 'A person must approve this revision. The assistant cannot approve or release it.') }) }));
}
