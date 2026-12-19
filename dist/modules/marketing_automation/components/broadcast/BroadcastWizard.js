'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
import { fieldsForAudience } from "../../lib/audience/field-catalog.js";
import { abSplitCounts, winnerLandsInQuietHours } from "../../lib/broadcast/split-preview.js";
import { withAudienceExcluded } from "../../lib/broadcast/audience.js";
import { broadcastSlug } from "../../lib/email/compile-document.js";
import { documentHasUnsubscribe, emptyBlocksDocument } from "../../lib/email/document-edit.js";
import { compileEmailDocument } from "../../lib/email/compile-document.js";
import { substitutePreviewSamples } from "../../lib/email/preview-samples.js";
import { useBrandKit } from "../email/useBrandKit.js";
import { emailDocumentSchema } from "../../lib/email/schema.js";
import { COPY_PLACEHOLDERS } from "../../lib/interpolate.js";
const WINDOWS = [60, 120, 240, 480, 1440];
export function BroadcastWizard({ campaignId }) {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [step, setStep] = React.useState(0);
    const [name, setName] = React.useState('');
    const [definition, setDefinition] = React.useState({ version: 1, audience: null, steps: [] });
    const [config, setConfig] = React.useState({
        useRecipientTimezone: false,
        fallbackTimezone: 'UTC',
        batchSize: 500,
        batchIntervalSeconds: 60,
        autoUtm: { enabled: true, source: 'open_mercato', medium: 'email' },
    });
    const [document, setDocument] = React.useState(emptyBlocksDocument());
    const [exclude, setExclude] = React.useState(null);
    const brandKit = useBrandKit();
    const capabilities = useMarketingCapabilities();
    const [origin, setOrigin] = React.useState(null);
    const [reviewedAt, setReviewedAt] = React.useState(null);
    const [allSubscribed, setAllSubscribed] = React.useState(true);
    const [palette, setPalette] = React.useState(null);
    const [estimate, setEstimate] = React.useState(null);
    const [pauseOnOpenDeal, setPauseOnOpenDeal] = React.useState(false);
    const [explainOpen, setExplainOpen] = React.useState(false);
    const [dirty, setDirty] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [confirmSend, setConfirmSend] = React.useState(null);
    const [testVariant, setTestVariant] = React.useState('a');
    const [loading, setLoading] = React.useState(true);
    useUnsavedGuard(dirty, () => confirm({ text: t('marketing_automation.studio.unsaved', 'Leave without saving?') }));
    React.useEffect(() => {
        void Promise.all([
            apiCall(`/api/marketing_automation/campaigns/${campaignId}`),
            apiCall('/api/marketing_automation/palette'),
        ]).then(([campaign, paletteResult]) => {
            if (campaign.ok && campaign.result) {
                setName(campaign.result.name ?? '');
                setOrigin(campaign.result.origin ?? null);
                setReviewedAt(campaign.result.reviewedAt ?? null);
                if (campaign.result.definition)
                    setDefinition(campaign.result.definition);
                if (campaign.result.broadcastConfig) {
                    const stored = campaign.result.broadcastConfig;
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
            void apiCall(`/api/marketing_automation/campaigns/${campaignId}/audience-estimate`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ audience: withAudienceExcluded(allSubscribed ? null : definition.audience, exclude) }),
            }).then((result) => {
                if (result.ok && result.result)
                    setEstimate(result.result);
            });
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
    const send = async (mode) => {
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
    const testSend = async (locale, variantId) => {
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
        return _jsx(Spinner, {});
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(Input, { value: name, "aria-label": t('marketing_automation.broadcast.name', 'Broadcast name'), onChange: (event) => { setName(event.target.value); setDirty(true); } }), _jsx(Button, { type: "button", variant: "outline", disabled: saving, onClick: () => void save(), children: saving ? _jsx(Spinner, {}) : t('marketing_automation.action.save', 'Save') })] }), _jsx(AiReviewBanner, { kind: "campaign", id: campaignId, origin: origin, reviewedAt: reviewedAt, current: { definition, broadcastConfig: config }, onApproved: () => setReviewedAt(new Date().toISOString()) }), _jsx("a", { className: "text-sm text-muted-foreground underline", href: "/backend/marketing/campaigns?tab=broadcasts", children: t('marketing_automation.broadcast.backToList', 'Back to broadcasts') }), _jsx(StepIndicator, { steps: ['recipients', 'content', 'schedule', 'review'].map((key, index) => ({
                    id: String(index),
                    label: t(`marketing_automation.broadcast.step.${key}`, key),
                    status: index < step ? 'complete' : index === step ? 'current' : 'pending',
                })), clickableStatuses: ['pending', 'current', 'complete'], onStepClick: (id) => setStep(Number(id)) }), step === 0 ? (_jsxs("div", { className: "grid gap-4 lg:grid-cols-[65%_35%]", children: [_jsxs("div", { className: "space-y-3", children: [_jsxs("label", { className: "flex items-center gap-2 text-sm text-foreground", children: [_jsx("input", { type: "checkbox", checked: allSubscribed, onChange: (event) => { setAllSubscribed(event.target.checked); setDirty(true); } }), t('marketing_automation.broadcast.allSubscribed', 'All subscribed customers')] }), allSubscribed ? null : (_jsx(AudienceBuilder, { value: definition.audience, onChange: (audience) => { setDefinition({ ...definition, audience }); setDirty(true); }, fields: fieldsForAudience(palette?.audienceFields), options: palette?.audienceOptions ?? {} })), _jsxs("div", { children: [_jsx("div", { className: "mb-1 text-sm text-foreground", children: t('marketing_automation.broadcast.exclude', 'Exclude segments') }), _jsx(AudienceBuilder, { value: exclude, onChange: (next) => { setExclude(next); setDirty(true); }, fields: fieldsForAudience(palette?.audienceFields), options: palette?.audienceOptions ?? {}, emptyLabel: t('marketing_automation.broadcast.excludeEmpty', 'No exclusions. Add a condition to skip a specific group.') })] }), _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.broadcast.suppressed', 'Unsubscribed and suppressed addresses are left out automatically.') })] }), _jsxs("aside", { className: "h-fit rounded-md border border-border p-3 lg:sticky lg:top-4", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: t('marketing_automation.broadcast.estimate', 'Audience estimate') }), _jsx("div", { className: "mt-2 text-2xl text-foreground", children: estimate ? estimate.count : '—' }), _jsx("p", { className: "text-xs text-muted-foreground", children: estimate ? formatEstimate(t, estimate) : '' }), estimate?.count === 0 ? _jsx("p", { className: "mt-2 text-sm text-status-warning-text", children: t('marketing_automation.broadcast.zeroRecipients', 'This audience has 0 recipients.') }) : null] })] })) : null, step === 1 ? (_jsxs("div", { className: "space-y-3", children: [_jsxs("label", { className: "block text-sm text-foreground", children: [t('marketing_automation.broadcast.subjectA', 'Subject (Variant A)'), " ", subject.length, "/500", _jsx(Input, { value: subject, onChange: (event) => { setDocument({ ...document, localeOverrides: { ...document.localeOverrides, en: { ...document.localeOverrides?.en, subject: event.target.value } } }); setDirty(true); } })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.studio.variable', 'Variable'), _jsxs("select", { className: "ml-2 rounded-md border border-border bg-card px-2 py-1", value: "", onChange: (event) => {
                                    if (!event.target.value)
                                        return;
                                    setDocument({ ...document, localeOverrides: { ...document.localeOverrides, en: { ...document.localeOverrides?.en, subject: `${subject}${event.target.value}` } } });
                                }, children: [_jsx("option", { value: "", children: t('marketing_automation.broadcast.addVariable', '+ Variable') }), COPY_PLACEHOLDERS.map((token) => _jsx("option", { value: token, children: token }, token))] })] }), _jsx(Input, { value: preheader, "aria-label": t('marketing_automation.studio.preheader', 'Preheader'), onChange: (event) => setDocument({ ...document, localeOverrides: { ...document.localeOverrides, en: { ...document.localeOverrides?.en, preheader: event.target.value } } }) }), _jsx(Input, { value: config.fromName ?? '', "aria-label": t('marketing_automation.broadcast.fromName', 'From name'), placeholder: t('marketing_automation.broadcast.fromName', 'From name'), onChange: (event) => setConfig({ ...config, fromName: event.target.value || null }) }), _jsx(Input, { value: config.replyTo ?? '', "aria-label": t('marketing_automation.broadcast.replyTo', 'Reply-to'), placeholder: t('marketing_automation.broadcast.replyTo', 'Reply-to'), onChange: (event) => setConfig({ ...config, replyTo: event.target.value || null }) }), _jsxs("label", { className: "flex items-center gap-2 text-sm text-foreground", children: [_jsx("input", { type: "checkbox", checked: config.autoUtm?.enabled !== false, onChange: (event) => setConfig({ ...config, autoUtm: { enabled: event.target.checked, source: 'open_mercato', medium: 'email', campaign: broadcastSlug(name) } }) }), t('marketing_automation.broadcast.autoUtm', 'Auto-UTM (utm_source=open_mercato, utm_medium=email)')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm text-foreground", children: [_jsx("input", { type: "checkbox", checked: Boolean(ab?.enabled), onChange: (event) => setConfig({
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
                                }) }), t('marketing_automation.broadcast.abToggle', 'A/B test subject')] }), ab?.enabled ? (_jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsx(Input, { value: ab.variants[1]?.subject ?? '', "aria-label": t('marketing_automation.broadcast.subjectB', 'Variant B'), onChange: (event) => setConfig({ ...config, abTest: { ...ab, variants: [ab.variants[0], { ...ab.variants[1], subject: event.target.value }] } }) }), _jsxs("label", { className: "block text-sm text-foreground", children: [t('marketing_automation.broadcast.sample', 'Sample'), " ", ab.samplePercent, "%", split ? ` — A ${split.variantA}, B ${split.variantB}` : '', _jsx("input", { type: "range", min: 10, max: 50, value: ab.samplePercent, onChange: (event) => setConfig({ ...config, abTest: { ...ab, samplePercent: Number(event.target.value) } }) })] }), _jsxs("select", { className: "rounded-md border border-border bg-card px-2 py-1 text-sm", value: ab.metric, onChange: (event) => setConfig({ ...config, abTest: { ...ab, metric: event.target.value } }), children: [_jsx("option", { value: "open_rate", children: t('marketing_automation.broadcast.metric.open', 'Open rate') }), _jsx("option", { value: "click_rate", children: t('marketing_automation.broadcast.metric.click', 'CTR') }), _jsx("option", { value: "true_net_paid_revenue", children: t('marketing_automation.broadcast.metric.revenue', 'True Net Paid Revenue') })] }), ab.metric === 'true_net_paid_revenue' ? (_jsx("div", { className: "flex flex-wrap gap-1", children: [24, 48, 72, 168].map((hours) => (_jsx(Button, { type: "button", size: "sm", variant: (ab.conversionWindowHours ?? 48) === hours ? 'default' : 'outline', onClick: () => setConfig({ ...config, abTest: { ...ab, conversionWindowHours: hours } }), children: hours === 168 ? '7d' : `${hours}h` }, hours))) })) : null, _jsx("div", { className: "flex flex-wrap gap-1", children: WINDOWS.map((minutes) => (_jsx(Button, { type: "button", size: "sm", variant: ab.evaluationWindowMinutes === minutes ? 'default' : 'outline', onClick: () => setConfig({ ...config, abTest: { ...ab, evaluationWindowMinutes: minutes } }), children: t('marketing_automation.broadcast.window', '{hours}h').replace('{hours}', String(minutes / 60)) }, minutes))) }), recipients < 100 ? _jsx("p", { className: "text-sm text-status-warning-text", children: t('marketing_automation.broadcast.smallSample', 'Fewer than 100 recipients. An A/B result will be noisy.') }) : null, _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.broadcast.tie', 'A tie sends variant A.') }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.broadcast.testVariant', 'Test send variant'), _jsxs("select", { className: "ml-2 rounded-md border border-border bg-card px-2 py-1", value: testVariant, onChange: (event) => setTestVariant(event.target.value), children: [_jsx("option", { value: "a", children: "A" }), _jsx("option", { value: "b", children: "B" })] })] })] })) : null, _jsx("div", { className: "h-[70vh]", children: _jsx(EmailStudio, { document: document, brandKit: brandKit, onChange: (next) => { setDocument(next); setDirty(true); }, hasCatalog: palette?.capabilities?.hasCatalog ?? capabilities.hasCatalog, hasAttachments: palette?.capabilities?.hasAttachments ?? capabilities.hasAttachments, campaignId: campaignId, variantId: testVariant, onTestSend: (locale) => void testSend(locale, testVariant) }) })] })) : null, step === 2 ? (_jsxs("div", { className: "space-y-3", children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx("input", { type: "radio", checked: !config.scheduledAt, onChange: () => setConfig({ ...config, scheduledAt: null }) }), t('marketing_automation.broadcast.sendNow', 'Send now')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx("input", { type: "radio", checked: Boolean(config.scheduledAt), onChange: () => setConfig({ ...config, scheduledAt: new Date().toISOString() }) }), t('marketing_automation.broadcast.schedule', 'Schedule date and time')] }), config.scheduledAt ? _jsx(Input, { type: "datetime-local", value: config.scheduledAt.slice(0, 16), onChange: (event) => setConfig({ ...config, scheduledAt: new Date(event.target.value).toISOString() }) }) : null, _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx("input", { type: "checkbox", checked: config.useRecipientTimezone, onChange: (event) => setConfig({ ...config, useRecipientTimezone: event.target.checked }) }), t('marketing_automation.broadcast.recipientZone', 'Send in the recipient timezone')] }), _jsx(Input, { value: config.fallbackTimezone, "aria-label": t('marketing_automation.broadcast.fallbackZone', 'Fallback timezone'), onChange: (event) => setConfig({ ...config, fallbackTimezone: event.target.value }) }), _jsx(Input, { type: "number", value: config.batchSize, "aria-label": t('marketing_automation.broadcast.batchSize', 'Batch size'), onChange: (event) => setConfig({ ...config, batchSize: Number(event.target.value) || 1 }) }), _jsx(Input, { type: "number", value: config.batchIntervalSeconds, "aria-label": t('marketing_automation.broadcast.batchInterval', 'Seconds between batches'), onChange: (event) => setConfig({ ...config, batchIntervalSeconds: Number(event.target.value) || 0 }) }), ab?.enabled ? (_jsx("p", { className: "text-sm text-foreground", children: t('marketing_automation.broadcast.winnerPreview', 'Winner sends {hours}h after the start.')
                            .replace('{hours}', String(ab.evaluationWindowMinutes / 60)) })) : null, ab?.enabled && quiet ? (_jsx("p", { className: "rounded-md bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text", children: t('marketing_automation.broadcast.quietWarning', 'The winner send lands in quiet hours. Those messages wait until the window opens.') })) : null] })) : null, step === 3 ? (_jsxs("div", { className: "grid gap-4 lg:grid-cols-2", children: [_jsxs("ul", { className: "space-y-2 text-sm text-foreground", children: [_jsx(ChecklistRow, { ok: recipients > 0, label: recipients > 0 ? t('marketing_automation.broadcast.check.recipientsOk', 'Recipients look ready.') : t('marketing_automation.broadcast.check.recipients', 'Blocked: 0 recipients.'), onFix: () => setStep(0), fixLabel: t('marketing_automation.broadcast.fix', 'Fix') }), _jsx(ChecklistRow, { ok: subject.trim().length > 0, label: subject.trim() ? t('marketing_automation.broadcast.check.subjectOk', 'Subject is set.') : t('marketing_automation.broadcast.check.subject', 'Subject is empty.'), onFix: () => setStep(1), fixLabel: t('marketing_automation.broadcast.fix', 'Fix') }), _jsx(ChecklistRow, { ok: !missingUnsubscribe, label: missingUnsubscribe ? t('marketing_automation.broadcast.check.unsubscribe', 'Blocked: {{unsubscribeUrl}} is missing.') : t('marketing_automation.broadcast.check.unsubscribeOk', 'Unsubscribe link is present.'), onFix: () => setStep(1), fixLabel: t('marketing_automation.broadcast.fix', 'Fix') }), _jsx(ChecklistRow, { ok: Boolean(config.fromName), label: config.fromName ? t('marketing_automation.broadcast.check.fromOk', 'From name is set.') : t('marketing_automation.broadcast.check.from', 'From name is still the default.'), onFix: () => setStep(1), fixLabel: t('marketing_automation.broadcast.fix', 'Fix') }), _jsxs("li", { className: "rounded-md border border-border px-3 py-2", children: [_jsxs("label", { className: "flex items-center gap-2", children: [_jsx("input", { type: "checkbox", checked: pauseOnOpenDeal, onChange: (event) => { setPauseOnOpenDeal(event.target.checked); setConfig({ ...config, pauseOnOpenDeal: event.target.checked }); } }), t('marketing_automation.broadcast.smartGuard', 'Skip recipients with an open deal')] }), _jsxs("p", { className: "mt-1 text-xs text-muted-foreground", children: [t('marketing_automation.broadcast.smartGuardCount', 'Contacts with an open deal'), ": ", estimate?.openDealCount ?? 0] }), _jsxs("p", { className: "mt-1 text-xs text-muted-foreground", children: [t('marketing_automation.broadcast.serviceGuardCount', 'Service Guard: excluded recipients with an open return or warranty claim'), ": ", estimate?.serviceGuardCount ?? 0] }), _jsx("button", { type: "button", className: "mt-1 text-xs underline", onClick: () => setExplainOpen((open) => !open), children: t('marketing_automation.broadcast.explain', 'Why contacts are skipped') }), explainOpen ? _jsx("p", { className: "mt-1 text-xs", children: t('marketing_automation.broadcast.explainBody', 'Smart Guard skips promotional sends while a linked deal is open. Transactional and DOI mail still go out.') }) : null] })] }), _jsx(PreviewFrame, { title: t('marketing_automation.studio.livePreview', 'Live preview'), className: "h-[480px] w-full rounded-md border border-border bg-card", html: substitutePreviewSamples(compileEmailDocument({ document, brandKit }).html) }), _jsxs("div", { className: "flex gap-2 lg:col-span-2", children: [_jsx(Button, { type: "button", disabled: blocked, onClick: () => setConfirmSend('now'), children: t('marketing_automation.broadcast.sendNow', 'Send now') }), _jsx(Button, { type: "button", variant: "outline", disabled: blocked || !config.scheduledAt, onClick: () => setConfirmSend('schedule'), children: t('marketing_automation.broadcast.scheduleAction', 'Schedule broadcast') })] })] })) : null, _jsxs("div", { className: "flex items-center justify-between border-t border-border pt-3", children: [_jsx(Button, { type: "button", variant: "outline", disabled: step === 0, onClick: () => setStep((current) => Math.max(0, current - 1)), children: t('marketing_automation.broadcast.back', 'Back') }), _jsx("span", { className: "text-xs text-muted-foreground", children: dirty ? t('marketing_automation.canvas.unsavedChanges', 'Unsaved changes') : t('marketing_automation.broadcast.savedQuiet', 'Saved') }), step < 3 ? (_jsx(Button, { type: "button", onClick: () => setStep((current) => Math.min(3, current + 1)), children: t('marketing_automation.broadcast.next', 'Next') })) : _jsx("span", {})] }), confirmSend ? (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4", children: _jsxs("div", { className: "max-w-lg rounded-xl border border-border bg-card p-4 shadow-xl", children: [_jsx("p", { className: "text-sm text-foreground", children: split
                                ? t('marketing_automation.broadcast.confirmSplit', 'Now: {percent}% (A: {a}, B: {b}) -> in {hours}h: winner to {holdoutPercent}% ({holdout})')
                                    .replace('{percent}', String(ab?.samplePercent ?? 0))
                                    .replace('{a}', String(split.variantA))
                                    .replace('{b}', String(split.variantB))
                                    .replace('{hours}', String((ab?.evaluationWindowMinutes ?? 0) / 60))
                                    .replace('{holdoutPercent}', String(100 - (ab?.samplePercent ?? 0)))
                                    .replace('{holdout}', String(split.holdout))
                                : t('marketing_automation.broadcast.confirmPlain', 'Send this broadcast to {count} people.').replace('{count}', String(recipients)) }), _jsxs("div", { className: "mt-3 flex justify-end gap-2", children: [_jsx(Button, { type: "button", variant: "outline", onClick: () => setConfirmSend(null), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: () => void send(confirmSend), children: t('marketing_automation.broadcast.confirm', 'Confirm') })] })] }) })) : null, ConfirmDialogElement] }));
}
function formatEstimate(t, estimate) {
    const template = estimate.qualifier === 'exact'
        ? t('marketing_automation.broadcast.estimateExact', '{count} of {total}')
        : t('marketing_automation.broadcast.estimateAtMost', 'at most {count} of {total}');
    return template.replace('{count}', String(estimate.count)).replace('{total}', String(estimate.total));
}
function ChecklistRow({ ok, label, onFix, fixLabel }) {
    return (_jsxs("li", { className: "flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2", children: [_jsxs("span", { children: [ok ? '✓' : '✕', " ", label] }), ok ? null : _jsx("button", { type: "button", className: "text-sm underline", onClick: onFix, children: fixLabel })] }));
}
