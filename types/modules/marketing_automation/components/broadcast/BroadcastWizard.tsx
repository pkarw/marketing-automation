'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { Input } from "@open-mercato/ui/primitives/input";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AudienceBuilder } from "../AudienceBuilder.js";
import { EmailStudio } from "../email/EmailStudio.js";
import { PreviewFrame } from "../email/PreviewFrame.js";
import { useMarketingCapabilities } from "../email/useMarketingCapabilities.js";
import { AiReviewBanner } from "../ai/AiReviewBanner.js";
import { useUnsavedGuard } from "../useUnsavedGuard.js";
import { fieldsForAudience, type AudienceField } from "../../lib/audience/field-catalog.js";
import { abSplitCounts, winnerLandsInQuietHours } from "../../lib/broadcast/split-preview.js";
import { withAudienceExcluded } from "../../lib/broadcast/audience.js";
import { broadcastSlug } from "../../lib/email/compile-document.js";
import { documentHasUnsubscribe, emptyBlocksDocument } from "../../lib/email/document-edit.js";
import { compileEmailDocument } from "../../lib/email/compile-document.js";
import { substitutePreviewSamples } from "../../lib/email/preview-samples.js";
import { useBrandKit } from "../email/useBrandKit.js";
import { emailDocumentSchema, type BroadcastConfig, type EmailDocumentV1 } from "../../lib/email/schema.js";
import { COPY_PLACEHOLDERS } from "../../lib/interpolate.js";
type Definition = {
    version: 1;
    audience: unknown;
    steps: Array<{
        id: string;
        type: string;
        params: Record<string, unknown>;
    }>;
    exit?: unknown;
};
type Palette = {
    audienceFields?: AudienceField[];
    audienceOptions?: Record<string, Array<{
        value: string;
        label: string;
    }>>;
    capabilities?: {
        hasCatalog?: boolean;
        hasAttachments?: boolean;
    };
};
const WINDOWS = [60, 120, 240, 480, 1440];
export function BroadcastWizard({ campaignId }: {
    campaignId: string;
}) {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [step, setStep] = React.useState(0);
    const [name, setName] = React.useState('');
    const [definition, setDefinition] = React.useState<Definition>({ version: 1, audience: null, steps: [] });
    const [config, setConfig] = React.useState<BroadcastConfig>({
        useRecipientTimezone: false,
        fallbackTimezone: 'UTC',
        batchSize: 500,
        batchIntervalSeconds: 60,
        autoUtm: { enabled: true, source: 'open_mercato', medium: 'email' },
    });
    const [document, setDocument] = React.useState<EmailDocumentV1>(emptyBlocksDocument());
    const [exclude, setExclude] = React.useState<unknown>(null);
    const brandKit = useBrandKit();
    const capabilities = useMarketingCapabilities();
    const [origin, setOrigin] = React.useState<'ai' | 'mcp' | null>(null);
    const [reviewedAt, setReviewedAt] = React.useState<string | null>(null);
    const [allSubscribed, setAllSubscribed] = React.useState(true);
    const [palette, setPalette] = React.useState<Palette | null>(null);
    const [estimate, setEstimate] = React.useState<{
        count: number;
        qualifier: string;
        total: number;
        openDealCount?: number;
        serviceGuardCount?: number;
    } | null>(null);
    const [pauseOnOpenDeal, setPauseOnOpenDeal] = React.useState(false);
    const [explainOpen, setExplainOpen] = React.useState(false);
    const [dirty, setDirty] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [confirmSend, setConfirmSend] = React.useState<'now' | 'schedule' | null>(null);
    const [testVariant, setTestVariant] = React.useState<'a' | 'b'>('a');
    const [loading, setLoading] = React.useState(true);
    useUnsavedGuard(dirty, () => confirm({ text: t('marketing_automation.studio.unsaved', 'Leave without saving?') }));
    React.useEffect(() => {
        void Promise.all([
            apiCall<{
                name?: string;
                definition?: Definition;
                broadcastConfig?: BroadcastConfig;
                origin?: 'ai' | 'mcp' | null;
                reviewedAt?: string | null;
            }>(`/api/marketing_automation/campaigns/${campaignId}`),
            apiCall<Palette>('/api/marketing_automation/palette'),
        ]).then(([campaign, paletteResult]) => {
            if (campaign.ok && campaign.result) {
                setName(campaign.result.name ?? '');
                setOrigin(campaign.result.origin ?? null);
                setReviewedAt(campaign.result.reviewedAt ?? null);
                if (campaign.result.definition)
                    setDefinition(campaign.result.definition);
                if (campaign.result.broadcastConfig) {
                    const stored = campaign.result.broadcastConfig as {
                        includeAudience?: unknown;
                        excludeAudience?: unknown;
                    };
                    setConfig({ ...config, ...campaign.result.broadcastConfig });
                    setExclude(stored.excludeAudience ?? null);
                    if ('includeAudience' in stored) {
                        setAllSubscribed(stored.includeAudience == null);
                        if (campaign.result.definition) {
                            setDefinition({ ...campaign.result.definition, audience: stored.includeAudience ?? null });
                        }
                    }
                }
                const email = campaign.result.definition?.steps.find((item) => item.type === 'send_email');
                const parsed = emailDocumentSchema.safeParse(email?.params.emailDocument);
                if (parsed.success)
                    setDocument(parsed.data);
                else if (typeof email?.params.bodyHtml === 'string') {
                    setDocument({ ...emptyBlocksDocument(), editorMode: 'html', localeOverrides: { en: { bodyHtml: email.params.bodyHtml, subject: String(email.params.subject ?? '') } } });
                }
                setAllSubscribed(campaign.result.definition?.audience == null);
            }
            if (paletteResult.ok)
                setPalette(paletteResult.result ?? null);
            setLoading(false);
        });
    }, [campaignId]);
    React.useEffect(() => {
        const handle = window.setTimeout(() => {
            void apiCall<{
                count: number;
                qualifier: string;
                total: number;
            }>(`/api/marketing_automation/campaigns/${campaignId}/audience-estimate`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ audience: withAudienceExcluded(allSubscribed ? null : definition.audience, exclude) }),
            }).then((result) => { if (result.ok && result.result)
                setEstimate(result.result); });
        }, 400);
        return () => window.clearTimeout(handle);
    }, [allSubscribed, definition.audience, exclude, campaignId]);
    const subject = document.localeOverrides?.en?.subject ?? '';
    const preheader = document.localeOverrides?.en?.preheader ?? '';
    const recipients = estimate?.count ?? 0;
    const ab = config.abTest;
    const split = ab?.enabled ? abSplitCounts(recipients, ab.samplePercent) : null;
    const missingUnsubscribe = !documentHasUnsubscribe(document);
    const blocked = recipients === 0 || missingUnsubscribe;
    const quiet = winnerLandsInQuietHours({
        start: config.scheduledAt ? new Date(config.scheduledAt) : new Date(),
        windowMinutes: ab?.enabled ? ab.evaluationWindowMinutes : 0,
        timeZone: config.fallbackTimezone || 'UTC',
        quietHours: { startHour: 21, endHour: 8 },
    });
    const save = async () => {
        setSaving(true);
        const rawInclude = allSubscribed ? null : definition.audience;
        const steps = [{
                id: definition.steps.find((item) => item.type === 'send_email')?.id ?? 'broadcast-email',
                type: 'send_email',
                params: {
                    subject,
                    preheader,
                    bodyHtml: document.localeOverrides?.en?.bodyHtml ?? '',
                    emailDocument: document,
                },
            }];
        try {
            await apiCallOrThrow(`/api/marketing_automation/broadcasts/${campaignId}`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    name,
                    definition: { ...definition, audience: withAudienceExcluded(rawInclude, exclude), steps },
                    broadcastConfig: {
                        ...config,
                        autoUtm: { enabled: config.autoUtm?.enabled !== false, source: 'open_mercato', medium: 'email', campaign: config.autoUtm?.campaign || broadcastSlug(name) },
                        includeAudience: rawInclude,
                        excludeAudience: exclude,
                    },
                }),
            });
            setDirty(false);
            flash(t('marketing_automation.broadcast.saved', 'Broadcast saved.'), 'success');
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
        finally {
            setSaving(false);
        }
    };
    const send = async (mode: 'now' | 'schedule') => {
        await save();
        try {
            await apiCallOrThrow(`/api/marketing_automation/broadcasts/${campaignId}/schedule`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ scheduledAt: mode === 'now' ? null : config.scheduledAt }),
            });
            flash(t('marketing_automation.broadcast.scheduled', 'Broadcast scheduled.'), 'success');
            setConfirmSend(null);
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    const testSend = async (locale: string, variantId: string | null) => {
        const variant = variantId ?? (testVariant === 'b' ? config.abTest?.variants[1]?.id : config.abTest?.variants[0]?.id);
        try {
            await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/test-send`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ locale, variantId: variant, stepId: 'broadcast-email' }),
            });
            flash(t('marketing_automation.testSend.sent', 'Test sent.'), 'success');
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    React.useEffect(() => {
        if (!dirty || loading)
            return;
        const handle = window.setTimeout(() => { void save(); }, 1500);
        return () => window.clearTimeout(handle);
    }, [dirty, loading, name, document, config, exclude, definition]);
    if (loading)
        return <Spinner />;
    return (<div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input value={name} aria-label={t('marketing_automation.broadcast.name', 'Broadcast name')} onChange={(event) => { setName(event.target.value); setDirty(true); }}/>
        <Button type="button" variant="outline" disabled={saving} onClick={() => void save()}>{saving ? <Spinner /> : t('marketing_automation.action.save', 'Save')}</Button>
      </div>
      <AiReviewBanner kind="campaign" id={campaignId} origin={origin} reviewedAt={reviewedAt} current={{ definition, broadcastConfig: config }} onApproved={() => setReviewedAt(new Date().toISOString())}/>
      <a className="text-sm text-muted-foreground underline" href="/backend/marketing/campaigns?tab=broadcasts">{t('marketing_automation.broadcast.backToList', 'Back to broadcasts')}</a>
      <StepIndicator steps={['recipients', 'content', 'schedule', 'review'].map((key, index) => ({
            id: String(index),
            label: t(`marketing_automation.broadcast.step.${key}`, key),
            status: index < step ? 'complete' : index === step ? 'current' : 'pending',
        }))} clickableStatuses={['pending', 'current', 'complete']} onStepClick={(id) => setStep(Number(id))}/>

      {step === 0 ? (<div className="grid gap-4 lg:grid-cols-[65%_35%]">
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={allSubscribed} onChange={(event) => { setAllSubscribed(event.target.checked); setDirty(true); }}/>
              {t('marketing_automation.broadcast.allSubscribed', 'All subscribed customers')}
            </label>
            {allSubscribed ? null : (<AudienceBuilder value={definition.audience as never} onChange={(audience) => { setDefinition({ ...definition, audience }); setDirty(true); }} fields={fieldsForAudience(palette?.audienceFields)} options={palette?.audienceOptions ?? {}}/>)}
            <div>
              <div className="mb-1 text-sm text-foreground">{t('marketing_automation.broadcast.exclude', 'Exclude segments')}</div>
              <AudienceBuilder value={exclude as never} onChange={(next) => { setExclude(next); setDirty(true); }} fields={fieldsForAudience(palette?.audienceFields)} options={palette?.audienceOptions ?? {}} emptyLabel={t('marketing_automation.broadcast.excludeEmpty', 'No exclusions. Add a condition to skip a specific group.')}/>
            </div>
            <p className="text-xs text-muted-foreground">{t('marketing_automation.broadcast.suppressed', 'Unsubscribed and suppressed addresses are left out automatically.')}</p>
          </div>
          <aside className="h-fit rounded-md border border-border p-3 lg:sticky lg:top-4">
            <div className="text-sm font-medium text-foreground">{t('marketing_automation.broadcast.estimate', 'Audience estimate')}</div>
            <div className="mt-2 text-2xl text-foreground">{estimate ? estimate.count : '—'}</div>
            <p className="text-xs text-muted-foreground">{estimate ? formatEstimate(t, estimate) : ''}</p>
            {estimate?.count === 0 ? <p className="mt-2 text-sm text-status-warning-text">{t('marketing_automation.broadcast.zeroRecipients', 'This audience has 0 recipients.')}</p> : null}
          </aside>
        </div>) : null}

      {step === 1 ? (<div className="space-y-3">
          <label className="block text-sm text-foreground">
            {t('marketing_automation.broadcast.subjectA', 'Subject (Variant A)')} {subject.length}/500
            <Input value={subject} onChange={(event) => { setDocument({ ...document, localeOverrides: { ...document.localeOverrides, en: { ...document.localeOverrides?.en, subject: event.target.value } } }); setDirty(true); }}/>
          </label>
          <label className="block text-sm">
            {t('marketing_automation.studio.variable', 'Variable')}
            <select className="ml-2 rounded-md border border-border bg-card px-2 py-1" value="" onChange={(event) => {
                if (!event.target.value)
                    return;
                setDocument({ ...document, localeOverrides: { ...document.localeOverrides, en: { ...document.localeOverrides?.en, subject: `${subject}${event.target.value}` } } });
            }}>
              <option value="">{t('marketing_automation.broadcast.addVariable', '+ Variable')}</option>
              {COPY_PLACEHOLDERS.map((token) => <option key={token} value={token}>{token}</option>)}
            </select>
          </label>
          <Input value={preheader} aria-label={t('marketing_automation.studio.preheader', 'Preheader')} onChange={(event) => setDocument({ ...document, localeOverrides: { ...document.localeOverrides, en: { ...document.localeOverrides?.en, preheader: event.target.value } } })}/>
          <Input value={config.fromName ?? ''} aria-label={t('marketing_automation.broadcast.fromName', 'From name')} placeholder={t('marketing_automation.broadcast.fromName', 'From name')} onChange={(event) => setConfig({ ...config, fromName: event.target.value || null })}/>
          <Input value={config.replyTo ?? ''} aria-label={t('marketing_automation.broadcast.replyTo', 'Reply-to')} placeholder={t('marketing_automation.broadcast.replyTo', 'Reply-to')} onChange={(event) => setConfig({ ...config, replyTo: event.target.value || null })}/>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={config.autoUtm?.enabled !== false} onChange={(event) => setConfig({ ...config, autoUtm: { enabled: event.target.checked, source: 'open_mercato', medium: 'email', campaign: broadcastSlug(name) } })}/>
            {t('marketing_automation.broadcast.autoUtm', 'Auto-UTM (utm_source=open_mercato, utm_medium=email)')}
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={Boolean(ab?.enabled)} onChange={(event) => setConfig({
                ...config,
                abTest: event.target.checked ? {
                    enabled: true,
                    metric: 'open_rate',
                    samplePercent: 20,
                    evaluationWindowMinutes: 240,
                    tieBreaker: 'variant_a',
                    variants: [
                        { id: 'a', label: 'A', subject },
                        { id: 'b', label: 'B', subject: '' },
                    ],
                } : undefined,
            })}/>
            {t('marketing_automation.broadcast.abToggle', 'A/B test subject')}
          </label>
          {ab?.enabled ? (<div className="space-y-2 rounded-md border border-border p-3">
              <Input value={ab.variants[1]?.subject ?? ''} aria-label={t('marketing_automation.broadcast.subjectB', 'Variant B')} onChange={(event) => setConfig({ ...config, abTest: { ...ab, variants: [ab.variants[0], { ...ab.variants[1], subject: event.target.value }] } })}/>
              <label className="block text-sm text-foreground">
                {t('marketing_automation.broadcast.sample', 'Sample')} {ab.samplePercent}%
                {split ? ` — A ${split.variantA}, B ${split.variantB}` : ''}
                <input type="range" min={10} max={50} value={ab.samplePercent} onChange={(event) => setConfig({ ...config, abTest: { ...ab, samplePercent: Number(event.target.value) } })}/>
              </label>
              <select className="rounded-md border border-border bg-card px-2 py-1 text-sm" value={ab.metric} onChange={(event) => setConfig({ ...config, abTest: { ...ab, metric: event.target.value as 'open_rate' | 'click_rate' | 'conversion_rate' | 'true_net_paid_revenue' } })}>
                <option value="open_rate">{t('marketing_automation.broadcast.metric.open', 'Open rate')}</option>
                <option value="click_rate">{t('marketing_automation.broadcast.metric.click', 'CTR')}</option>
                <option value="true_net_paid_revenue">{t('marketing_automation.broadcast.metric.revenue', 'True Net Paid Revenue')}</option>
              </select>
              {ab.metric === 'true_net_paid_revenue' ? (<div className="flex flex-wrap gap-1">
                  {[24, 48, 72, 168].map((hours) => (<Button key={hours} type="button" size="sm" variant={(ab.conversionWindowHours ?? 48) === hours ? 'default' : 'outline'} onClick={() => setConfig({ ...config, abTest: { ...ab, conversionWindowHours: hours as 24 | 48 | 72 | 168 } })}>
                      {hours === 168 ? '7d' : `${hours}h`}
                    </Button>))}
                </div>) : null}
              <div className="flex flex-wrap gap-1">
                {WINDOWS.map((minutes) => (<Button key={minutes} type="button" size="sm" variant={ab.evaluationWindowMinutes === minutes ? 'default' : 'outline'} onClick={() => setConfig({ ...config, abTest: { ...ab, evaluationWindowMinutes: minutes } })}>
                    {t('marketing_automation.broadcast.window', '{hours}h').replace('{hours}', String(minutes / 60))}
                  </Button>))}
              </div>
              {recipients < 100 ? <p className="text-sm text-status-warning-text">{t('marketing_automation.broadcast.smallSample', 'Fewer than 100 recipients. An A/B result will be noisy.')}</p> : null}
              <p className="text-xs text-muted-foreground">{t('marketing_automation.broadcast.tie', 'A tie sends variant A.')}</p>
              <label className="block text-sm">
                {t('marketing_automation.broadcast.testVariant', 'Test send variant')}
                <select className="ml-2 rounded-md border border-border bg-card px-2 py-1" value={testVariant} onChange={(event) => setTestVariant(event.target.value as 'a' | 'b')}>
                  <option value="a">A</option>
                  <option value="b">B</option>
                </select>
              </label>
            </div>) : null}
          <div className="h-[70vh]">
            <EmailStudio document={document} brandKit={brandKit} onChange={(next) => { setDocument(next); setDirty(true); }} hasCatalog={palette?.capabilities?.hasCatalog ?? capabilities.hasCatalog} hasAttachments={palette?.capabilities?.hasAttachments ?? capabilities.hasAttachments} campaignId={campaignId} variantId={testVariant} onTestSend={(locale) => void testSend(locale, testVariant)}/>
          </div>
        </div>) : null}

      {step === 2 ? (<div className="space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" checked={!config.scheduledAt} onChange={() => setConfig({ ...config, scheduledAt: null })}/>
            {t('marketing_automation.broadcast.sendNow', 'Send now')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" checked={Boolean(config.scheduledAt)} onChange={() => setConfig({ ...config, scheduledAt: new Date().toISOString() })}/>
            {t('marketing_automation.broadcast.schedule', 'Schedule date and time')}
          </label>
          {config.scheduledAt ? <Input type="datetime-local" value={config.scheduledAt.slice(0, 16)} onChange={(event) => setConfig({ ...config, scheduledAt: new Date(event.target.value).toISOString() })}/> : null}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={config.useRecipientTimezone} onChange={(event) => setConfig({ ...config, useRecipientTimezone: event.target.checked })}/>
            {t('marketing_automation.broadcast.recipientZone', 'Send in the recipient timezone')}
          </label>
          <Input value={config.fallbackTimezone} aria-label={t('marketing_automation.broadcast.fallbackZone', 'Fallback timezone')} onChange={(event) => setConfig({ ...config, fallbackTimezone: event.target.value })}/>
          <Input type="number" value={config.batchSize} aria-label={t('marketing_automation.broadcast.batchSize', 'Batch size')} onChange={(event) => setConfig({ ...config, batchSize: Number(event.target.value) || 1 })}/>
          <Input type="number" value={config.batchIntervalSeconds} aria-label={t('marketing_automation.broadcast.batchInterval', 'Seconds between batches')} onChange={(event) => setConfig({ ...config, batchIntervalSeconds: Number(event.target.value) || 0 })}/>
          {ab?.enabled ? (<p className="text-sm text-foreground">
              {t('marketing_automation.broadcast.winnerPreview', 'Winner sends {hours}h after the start.')
                    .replace('{hours}', String(ab.evaluationWindowMinutes / 60))}
            </p>) : null}
          {ab?.enabled && quiet ? (<p className="rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text">
              {t('marketing_automation.broadcast.quietWarning', 'The winner send lands in quiet hours. Those messages wait until the window opens.')}
            </p>) : null}
        </div>) : null}

      {step === 3 ? (<div className="grid gap-4 lg:grid-cols-2">
          <ul className="space-y-2 text-sm text-foreground">
            <ChecklistRow ok={recipients > 0} label={recipients > 0 ? t('marketing_automation.broadcast.check.recipientsOk', 'Recipients look ready.') : t('marketing_automation.broadcast.check.recipients', 'Blocked: 0 recipients.')} onFix={() => setStep(0)} fixLabel={t('marketing_automation.broadcast.fix', 'Fix')}/>
            <ChecklistRow ok={subject.trim().length > 0} label={subject.trim() ? t('marketing_automation.broadcast.check.subjectOk', 'Subject is set.') : t('marketing_automation.broadcast.check.subject', 'Subject is empty.')} onFix={() => setStep(1)} fixLabel={t('marketing_automation.broadcast.fix', 'Fix')}/>
            <ChecklistRow ok={!missingUnsubscribe} label={missingUnsubscribe ? t('marketing_automation.broadcast.check.unsubscribe', 'Blocked: {{unsubscribeUrl}} is missing.') : t('marketing_automation.broadcast.check.unsubscribeOk', 'Unsubscribe link is present.')} onFix={() => setStep(1)} fixLabel={t('marketing_automation.broadcast.fix', 'Fix')}/>
            <ChecklistRow ok={Boolean(config.fromName)} label={config.fromName ? t('marketing_automation.broadcast.check.fromOk', 'From name is set.') : t('marketing_automation.broadcast.check.from', 'From name is still the default.')} onFix={() => setStep(1)} fixLabel={t('marketing_automation.broadcast.fix', 'Fix')}/>
            <li className="rounded-md border border-border px-3 py-2">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={pauseOnOpenDeal} onChange={(event) => { setPauseOnOpenDeal(event.target.checked); setConfig({ ...config, pauseOnOpenDeal: event.target.checked }); }}/>
                {t('marketing_automation.broadcast.smartGuard', 'Skip recipients with an open deal')}
              </label>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('marketing_automation.broadcast.smartGuardCount', 'Contacts with an open deal')}: {estimate?.openDealCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('marketing_automation.broadcast.serviceGuardCount', 'Service Guard: excluded recipients with an open return or warranty claim')}: {estimate?.serviceGuardCount ?? 0}
              </p>
              <button type="button" className="mt-1 text-xs underline" onClick={() => setExplainOpen((open) => !open)}>{t('marketing_automation.broadcast.explain', 'Why contacts are skipped')}</button>
              {explainOpen ? <p className="mt-1 text-xs">{t('marketing_automation.broadcast.explainBody', 'Smart Guard skips promotional sends while a linked deal is open. Transactional and DOI mail still go out.')}</p> : null}
            </li>
          </ul>
          <PreviewFrame title={t('marketing_automation.studio.livePreview', 'Live preview')} className="h-[480px] w-full rounded-md border border-border bg-card" html={substitutePreviewSamples(compileEmailDocument({ document, brandKit }).html)}/>
          <div className="flex gap-2 lg:col-span-2">
            <Button type="button" disabled={blocked} onClick={() => setConfirmSend('now')}>{t('marketing_automation.broadcast.sendNow', 'Send now')}</Button>
            <Button type="button" variant="outline" disabled={blocked || !config.scheduledAt} onClick={() => setConfirmSend('schedule')}>{t('marketing_automation.broadcast.scheduleAction', 'Schedule broadcast')}</Button>
          </div>
        </div>) : null}

      <div className="flex items-center justify-between border-t border-border pt-3">
        <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>{t('marketing_automation.broadcast.back', 'Back')}</Button>
        <span className="text-xs text-muted-foreground">{dirty ? t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') : t('marketing_automation.broadcast.savedQuiet', 'Saved')}</span>
        {step < 3 ? (<Button type="button" onClick={() => setStep((current) => Math.min(3, current + 1))}>{t('marketing_automation.broadcast.next', 'Next')}</Button>) : <span />}
      </div>

      {confirmSend ? (<div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4">
          <div className="max-w-lg rounded-xl border border-border bg-card p-4 shadow-xl">
            <p className="text-sm text-foreground">
              {split
                ? t('marketing_automation.broadcast.confirmSplit', 'Now: {percent}% (A: {a}, B: {b}) -> in {hours}h: winner to {holdoutPercent}% ({holdout})')
                    .replace('{percent}', String(ab?.samplePercent ?? 0))
                    .replace('{a}', String(split.variantA))
                    .replace('{b}', String(split.variantB))
                    .replace('{hours}', String((ab?.evaluationWindowMinutes ?? 0) / 60))
                    .replace('{holdoutPercent}', String(100 - (ab?.samplePercent ?? 0)))
                    .replace('{holdout}', String(split.holdout))
                : t('marketing_automation.broadcast.confirmPlain', 'Send this broadcast to {count} people.').replace('{count}', String(recipients))}
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setConfirmSend(null)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
              <Button type="button" onClick={() => void send(confirmSend)}>{t('marketing_automation.broadcast.confirm', 'Confirm')}</Button>
            </div>
          </div>
        </div>) : null}
      {ConfirmDialogElement}
    </div>);
}
function formatEstimate(t: (key: string, fallback?: string) => string, estimate: {
    count: number;
    qualifier: string;
    total: number;
}): string {
    const template = estimate.qualifier === 'exact'
        ? t('marketing_automation.broadcast.estimateExact', '{count} of {total}')
        : t('marketing_automation.broadcast.estimateAtMost', 'at most {count} of {total}');
    return template.replace('{count}', String(estimate.count)).replace('{total}', String(estimate.total));
}
function ChecklistRow({ ok, label, onFix, fixLabel }: {
    ok: boolean;
    label: string;
    onFix: () => void;
    fixLabel: string;
}) {
    return (<li className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
      <span>{ok ? '✓' : '✕'} {label}</span>
      {ok ? null : <button type="button" className="text-sm underline" onClick={onFix}>{fixLabel}</button>}
    </li>);
}
