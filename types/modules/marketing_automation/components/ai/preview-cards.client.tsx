"use client";
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import type { AiUiPartProps } from "@open-mercato/ui/ai";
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
export function CampaignPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        triggerLabel?: string;
        estimatedAudience?: number;
        stepsPreview?: Array<{
            index: number;
            label: string;
        }>;
        diff?: {
            added?: string[];
            changed?: string[];
            removed?: string[];
        };
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.campaign', 'Campaign draft')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/campaigns'} cta={t('marketing_automation.aiCards.openStudio', 'Open in Studio')}>
      <p className="text-muted-foreground">{data.triggerLabel} · {data.estimatedAudience ?? 0}</p>
      <ol className="mt-2 list-decimal pl-4">{(data.stepsPreview ?? []).map((step) => <li key={step.index}>{step.label}</li>)}</ol>
      {data.diff && ((data.diff.added?.length ?? 0) + (data.diff.changed?.length ?? 0) + (data.diff.removed?.length ?? 0) > 0) ? (<div className="mt-2 text-xs">
          {(data.diff.added ?? []).map((line) => <div key={line}>+ {line}</div>)}
          {(data.diff.changed ?? []).map((line) => <div key={line}>~ {line}</div>)}
          {(data.diff.removed ?? []).map((line) => <div key={line}>- {line}</div>)}
        </div>) : null}
    </CardShell>);
}
export function BroadcastPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        subject?: string;
        audienceSummary?: string;
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.broadcast', 'Broadcast draft')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/campaigns'} cta={t('marketing_automation.aiCards.openBroadcast', 'Open in Broadcast Studio')}>
      <p>{data.subject}</p>
      <p className="text-muted-foreground">{data.audienceSummary}</p>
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
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.form', 'Form draft')} badge={t('marketing_automation.aiCards.draft', 'Draft — a person must enable')} href={data.reviewUrl ?? '/backend/marketing/forms'} cta={t('marketing_automation.aiCards.openForms', 'Open in Forms Studio')}>
      <p>{t('marketing_automation.aiCards.doi', 'Double opt-in')}: {data.doubleOptIn ? 'ON' : 'OFF'}</p>
      <ul>{(data.fields ?? []).map((field) => <li key={field.label}>{field.label}</li>)}</ul>
    </CardShell>);
}
export function SegmentPreviewCard({ payload }: AiUiPartProps) {
    const t = useT();
    const data = (payload ?? {}) as {
        name?: string;
        matchedCount?: number;
        rulePills?: string[];
        reviewUrl?: string;
    };
    return (<CardShell title={data.name ?? t('marketing_automation.aiCards.segment', 'Segment draft')} badge={t('marketing_automation.aiCards.savedDraft', 'Draft saved')} href={data.reviewUrl ?? '/backend/marketing/segments'} cta={t('marketing_automation.aiCards.openSegments', 'Open in Segments')}>
      {(data.matchedCount ?? 0) === 0 ? <Alert status="warning"><AlertDescription>{t('marketing_automation.aiCards.zeroMatch', '0 matching contacts — check the conditions before using this in a campaign.')}</AlertDescription></Alert> : <p>{data.matchedCount}</p>}
      <div className="mt-2 flex flex-wrap gap-1">{(data.rulePills ?? []).map((pill) => <StatusBadge key={pill} variant="neutral">{pill}</StatusBadge>)}</div>
    </CardShell>);
}
