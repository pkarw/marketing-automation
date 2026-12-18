'use client';
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AudienceBuilder } from "../AudienceBuilder.js";
import { EmailStudio } from "../email/EmailStudio.js";
import { useUnsavedGuard } from "../useUnsavedGuard.js";
import { fieldsForAudience, type AudienceField } from "../../lib/audience/field-catalog.js";
import { abSplitCounts, winnerLandsInQuietHours } from "../../lib/broadcast/split-preview.js";
import { broadcastSlug } from "../../lib/email/compile-document.js";
import { documentHasUnsubscribe, emptyBlocksDocument } from "../../lib/email/document-edit.js";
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
    const [allSubscribed, setAllSubscribed] = React.useState(true);
    const [palette, setPalette] = React.useState<Palette | null>(null);
    const [estimate, setEstimate] = React.useState<{
        count: number;
        qualifier: string;
        total: number;
    } | null>(null);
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
            }>(`/api/marketing_automation/campaigns/${campaignId}`),
            apiCall<Palette>('/api/marketing_automation/palette'),
        ]).then(([campaign, paletteResult]) => {
            if (campaign.ok && campaign.result) {
                setName(campaign.result.name ?? '');
                if (campaign.result.definition)
                    setDefinition(campaign.result.definition);
                if (campaign.result.broadcastConfig)
                    setConfig({ ...config, ...campaign.result.broadcastConfig });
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
                body: JSON.stringify({ audience: allSubscribed ? null : definition.audience }),
            }).then((result) => { if (result.ok && result.result)
                setEstimate(result.result); });
        }, 400);
        return () => window.clearTimeout(handle);
    }, [allSubscribed, definition.audience, campaignId]);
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
                    definition: { ...definition, audience: allSubscribed ? null : definition.audience, steps },
                    broadcastConfig: {
                        ...config,
                        autoUtm: { enabled: config.autoUtm?.enabled !== false, source: 'open_mercato', medium: 'email', campaign: config.autoUtm?.campaign || broadcastSlug(name) },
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
    if (loading)
        return <Spinner />;
    return (<div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input value={name} aria-label={t('marketing_automation.broadcast.name', 'Broadcast name')} onChange={(event) => { setName(event.target.value); setDirty(true); }}/>
        <Button type="button" variant="outline" disabled={saving} onClick={() => void save()}>{saving ? <Spinner /> : t('marketing_automation.action.save', 'Save')}</Button>
      </div>
      <ol className="flex flex-wrap gap-2">
        {['recipients', 'content', 'schedule', 'review'].map((key, index) => (<li key={key}>
            <button type="button" className={['rounded-full border px-3 py-1 text-sm', step === index ? 'border-primary text-foreground' : 'border-border text-muted-foreground'].join(' ')} onClick={() => setStep(index)}>
              {index + 1}. {t(`marketing_automation.broadcast.step.${key}`, key)}
            </button>
          </li>))}
      </ol>

      {step === 0 ? (<div className="grid gap-4 lg:grid-cols-[65%_35%]">
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={allSubscribed} onChange={(event) => { setAllSubscribed(event.target.checked); setDirty(true); }}/>
              {t('marketing_automation.broadcast.allSubscribed', 'All subscribed customers')}
            </label>
            {allSubscribed ? null : (<AudienceBuilder value={definition.audience as never} onChange={(audience) => { setDefinition({ ...definition, audience }); setDirty(true); }} fields={fieldsForAudience(palette?.audienceFields)} options={palette?.audienceOptions ?? {}}/>)}
            <div>
              <div className="mb-1 text-sm text-foreground">{t('marketing_automation.broadcast.exclude', 'Exclude segments')}</div>
              <AudienceBuilder value={exclude as never} onChange={(next) => { setExclude(next); setDirty(true); }} fields={fieldsForAudience(palette?.audienceFields)} options={palette?.audienceOptions ?? {}}/>
            </div>
            <p className="text-xs text-muted-foreground">{t('marketing_automation.broadcast.suppressed', 'Unsubscribed and suppressed addresses are left out automatically.')}</p>
          </div>
          <aside className="h-fit rounded-md border border-border p-3 lg:sticky lg:top-4">
            <div className="text-sm font-medium text-foreground">{t('marketing_automation.broadcast.estimate', 'Audience estimate')}</div>
            <div className="mt-2 text-2xl text-foreground">{estimate ? estimate.count : '—'}</div>
            <p className="text-xs text-muted-foreground">{estimate ? `${estimate.qualifier} / ${estimate.total}` : ''}</p>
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
              <select className="rounded-md border border-border bg-card px-2 py-1 text-sm" value={ab.metric} onChange={(event) => setConfig({ ...config, abTest: { ...ab, metric: event.target.value as 'open_rate' | 'click_rate' | 'conversion_rate' } })}>
                <option value="open_rate">{t('marketing_automation.broadcast.metric.open', 'Open rate')}</option>
                <option value="click_rate">{t('marketing_automation.broadcast.metric.click', 'CTR')}</option>
              </select>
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
            <EmailStudio document={document} onChange={(next) => { setDocument(next); setDirty(true); }} hasCatalog={palette?.capabilities?.hasCatalog} hasAttachments={palette?.capabilities?.hasAttachments} campaignId={campaignId} variantId={testVariant} onTestSend={(locale) => void testSend(locale, testVariant)}/>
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

      {step === 3 ? (<div className="space-y-3">
          <ul className="space-y-1 text-sm text-foreground">
            <li>{recipients === 0 ? t('marketing_automation.broadcast.check.recipients', 'Blocked: 0 recipients.') : t('marketing_automation.broadcast.check.recipientsOk', 'Recipients look ready.')}</li>
            <li>{missingUnsubscribe ? t('marketing_automation.broadcast.check.unsubscribe', 'Blocked: {{unsubscribeUrl}} is missing.') : t('marketing_automation.broadcast.check.unsubscribeOk', 'Unsubscribe link is present.')}</li>
          </ul>
          <div className="flex gap-2">
            <Button type="button" disabled={blocked} onClick={() => setConfirmSend('now')}>{t('marketing_automation.broadcast.sendNow', 'Send now')}</Button>
            <Button type="button" variant="outline" disabled={blocked || !config.scheduledAt} onClick={() => setConfirmSend('schedule')}>{t('marketing_automation.broadcast.scheduleAction', 'Schedule broadcast')}</Button>
          </div>
        </div>) : null}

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
