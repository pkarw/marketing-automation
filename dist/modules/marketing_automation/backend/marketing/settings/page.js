"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { TierMedal } from "../../../components/TierMedal.js";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { CheckboxField } from "@open-mercato/ui/primitives/checkbox-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { readApiErrorField } from "../../../components/apiError.js";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { FatigueGovernancePanel } from "../../../components/FatigueGovernancePanel.js";
import { InvoiceGuardPanel } from "../../../components/InvoiceGuardPanel.js";
import { TimezoneQuietHoursPanel } from "../../../components/TimezoneQuietHoursPanel.js";
const SETTINGS_PATH = '/api/marketing_automation/settings';
export default function MarketingSettingsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('settings');
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const scopeVersion = useOrganizationScopeVersion();
    const [settings, setSettings] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    /** The staff directory, so the pool is picked from real people rather than typed as uuids. */
    const [staff, setStaff] = React.useState([]);
    const [importReason, setImportReason] = React.useState('');
    const [importing, setImporting] = React.useState(false);
    const [importResult, setImportResult] = React.useState(null);
    /**
     * Reads the file in the browser and posts its text, rather than uploading it.
     *
     * The reason travels in the same payload that way, which matters because the reason is recorded on every row it
     * suppresses — a multipart upload with the reason in a separate field is two things that can disagree.
     */
    const importSuppressionList = async (file) => {
        const reason = importReason.trim();
        if (!reason) {
            flash(t('marketing_automation.settings.suppressionNeedsReason', 'Say where this list came from first — it is recorded on every customer it unsubscribes.'), 'error');
            return;
        }
        /**
         * Asked between choosing the file and applying it, because a file chooser is one mis-click and this
         * import has no undo: every address it matches is unsubscribed, and nothing in the module can put
         * somebody back on a list they were taken off. The file's name is in the question so a wrong pick is
         * visible at the moment it still costs nothing.
         */
        const confirmed = await confirm({
            text: t('marketing_automation.settings.confirmSuppressionImport', 'Unsubscribe everybody in {file}? This cannot be undone — nothing here can put somebody back on a list.').replace('{file}', file.name),
            variant: 'destructive',
        });
        if (!confirmed)
            return;
        setImporting(true);
        setImportResult(null);
        try {
            const csv = await file.text();
            const response = await runMutation(() => apiCallOrThrow('/api/marketing_automation/consent/import', {
                method: 'POST',
                body: JSON.stringify({ csv, reason }),
                headers: { 'content-type': 'application/json' },
            }));
            setImportResult(response.result ?? null);
        }
        catch {
            flash(t('marketing_automation.settings.suppressionFailed', 'Could not import that file.'), 'error');
        }
        finally {
            setImporting(false);
        }
    };
    /**
     * What the server last said, so a repeat of the same answer leaves the form alone.
     *
     * The organisation scope settles a moment after the page opens and triggers a second load; that load used to
     * replace the form with a spinner and then with the server's values, throwing away whatever had been typed in
     * the first second. A load that brings DIFFERENT values — another organisation picked — still replaces them.
     */
    const lastLoaded = React.useRef(null);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const [result, people] = await Promise.all([
                apiCall(SETTINGS_PATH),
                apiCall('/api/staff/team-members/assignable?pageSize=100'),
            ]);
            if (result.ok && result.result) {
                const loaded = JSON.stringify(result.result);
                if (loaded !== lastLoaded.current) {
                    lastLoaded.current = loaded;
                    setSettings(result.result);
                }
            }
            else
                setLoadFailed(true);
            setStaff((people.ok && Array.isArray(people.result?.items) ? people.result.items : [])
                .flatMap((member) => (member.userId ? [{ userId: member.userId, displayName: member.displayName ?? member.userId }] : [])));
        }
        catch {
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const save = async () => {
        if (!settings)
            return;
        setSaving(true);
        try {
            // optimistic-lock-exempt: per-tenant CONFIG, not a record — there is no row and no `updatedAt` to hold a
            // version against, which is the same reason this screen is not a `CrudForm`. Last write wins deliberately:
            // a concurrent edit of a tier ladder is not a conflict worth a dialogue about.
            const saved = await runMutation(() => apiCallOrThrow(SETTINGS_PATH, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(settings),
            }));
            if (saved.result) {
                lastLoaded.current = JSON.stringify(saved.result);
                setSettings(saved.result);
            }
            flash(t('marketing_automation.settings.saved', 'Settings saved.'), 'success');
        }
        catch (error) {
            const message = readApiErrorField(error, 'error');
            flash(message
                ? message
                : t('marketing_automation.settings.saveFailed', 'Could not save the settings.'), 'error');
        }
        finally {
            setSaving(false);
        }
    };
    const updateTier = (index, patch) => {
        if (!settings)
            return;
        const tiers = settings.loyaltyTiers.map((tier, position) => (position === index ? { ...tier, ...patch } : tier));
        setSettings({ ...settings, loyaltyTiers: tiers });
    };
    // Only before there is a form to show: a reload must not swap a form somebody is typing into for a spinner.
    if (loading && !settings)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('marketing_automation.settings.loading', 'Loading settings…') }) }) });
    if (loadFailed || !settings) {
        return (_jsx(Page, { children: _jsx(PageBody, { children: _jsx(ErrorMessage, { label: t('marketing_automation.settings.loadFailed', 'Could not load the settings.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') })) }) }) }));
    }
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsxs("div", { className: "max-w-6xl space-y-8", children: [settings.consentPolicyLegacyDefault ? (_jsx("div", { className: "rounded-md border border-amber-400 bg-amber-500/10 p-3 text-sm text-foreground", children: t('marketing_automation.settings.legacyConsent', 'This organization was upgraded from v0.1.0. People with no recorded email consent can still be emailed. Switch strict opt-in on if that is no longer what you want.') })) : null, _jsx(CheckboxField, { checked: settings.enterpriseReview === true, onCheckedChange: (checked) => setSettings({ ...settings, enterpriseReview: checked === true }), label: t('marketing_automation.settings.enterpriseReview', 'Enterprise Review: require approval before publishing') }), _jsx(CheckboxField, { checked: settings.requireDifferentReviewer === true, onCheckedChange: (checked) => setSettings({ ...settings, requireDifferentReviewer: checked === true }), label: t('marketing_automation.settings.requireDifferentReviewer', 'The author cannot approve their own campaign') }), _jsx(CheckboxField, { checked: settings.approvalsWorkflowBridge === true, onCheckedChange: (checked) => setSettings({ ...settings, approvalsWorkflowBridge: checked === true }), label: t('marketing_automation.settings.workflowsBridge', 'Also create approval tasks in Workflows when that module is available') }), _jsx(CheckboxField, { checked: settings.unrecordedConsentAllowsSending === true, onCheckedChange: (checked) => setSettings({ ...settings, unrecordedConsentAllowsSending: checked === true }), label: t('marketing_automation.settings.unrecordedAllows', 'Allow sending when no email consent is recorded') }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.unrecordedAllowsHelp', 'Off means strict opt-in: only people with a subscribed record receive email. On keeps the v0.1 behaviour.') }), _jsxs("div", { className: "space-y-3 rounded-md border border-border p-3", children: [_jsx("div", { className: "text-sm font-medium", children: t('marketing_automation.guards.sectionTitle', 'Customer protection (Smart Guards)') }), _jsx(CheckboxField, { checked: settings.pauseOnOpenDeal === true, onCheckedChange: (checked) => setSettings({ ...settings, pauseOnOpenDeal: checked === true }), label: t('marketing_automation.settings.pauseOnOpenDeal', 'Pause promotional sends while an open deal exists') }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.pauseOnOpenDealHelp', 'Off by default. A journey or broadcast can override this. Double opt-in mail is never held.') }), _jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsx(CheckboxField, { checked: settings.salesReplyAutoPauseConfig?.enabled !== false, onCheckedChange: (checked) => setSettings({ ...settings, salesReplyAutoPauseConfig: { ...(settings.salesReplyAutoPauseConfig ?? { enabled: true, scope: 'person', reaction: 'pause', pauseDays: 14 }), enabled: checked === true } }), label: t('marketing_automation.salesReplyPause.enabled', 'Pause journeys when a customer replies to sales') }), _jsxs(Select, { value: settings.salesReplyAutoPauseConfig?.scope ?? 'person', onValueChange: (value) => setSettings({ ...settings, salesReplyAutoPauseConfig: { ...(settings.salesReplyAutoPauseConfig ?? { enabled: true, scope: 'person', reaction: 'pause', pauseDays: 14 }), scope: value } }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.salesReplyPause.scope', 'Pause scope'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "person", children: t('marketing_automation.salesReplyPause.scope.person', 'This person') }), _jsx(SelectItem, { value: "company", children: t('marketing_automation.salesReplyPause.scope.company', 'Everyone at the company') })] })] }), _jsxs(Select, { value: settings.salesReplyAutoPauseConfig?.reaction ?? 'pause', onValueChange: (value) => setSettings({ ...settings, salesReplyAutoPauseConfig: { ...(settings.salesReplyAutoPauseConfig ?? { enabled: true, scope: 'person', reaction: 'pause', pauseDays: 14 }), reaction: value } }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.salesReplyPause.reaction', 'Reaction'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "pause", children: t('marketing_automation.salesReplyPause.reaction.pause', 'Pause the journey') }), _jsx(SelectItem, { value: "exit", children: t('marketing_automation.salesReplyPause.reaction.exit', 'Exit the journey') })] })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.salesReplyPause.pauseDays', 'Pause length (days)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 90, value: settings.salesReplyAutoPauseConfig?.pauseDays ?? 14, onChange: (event) => setSettings({ ...settings, salesReplyAutoPauseConfig: { ...(settings.salesReplyAutoPauseConfig ?? { enabled: true, scope: 'person', reaction: 'pause', pauseDays: 14 }), pauseDays: Number(event.target.value) } }) })] })] }), _jsx(CheckboxField, { checked: settings.serviceGuardConfig?.enabled !== false, onCheckedChange: (checked) => setSettings({ ...settings, serviceGuardConfig: { ...(settings.serviceGuardConfig ?? { enabled: true, onOpenReturn: true, onOpenWarranty: true, behavior: 'hold', holdDays: 14 }), enabled: checked === true } }), label: t('marketing_automation.guards.serviceGuard.title', 'Service Guard — returns and warranty claims') }), _jsx(CheckboxField, { checked: settings.serviceGuardConfig?.onOpenReturn !== false, onCheckedChange: (checked) => setSettings({ ...settings, serviceGuardConfig: { ...(settings.serviceGuardConfig ?? { enabled: true, onOpenReturn: true, onOpenWarranty: true, behavior: 'hold', holdDays: 14 }), onOpenReturn: checked === true } }), label: t('marketing_automation.guards.serviceGuard.onOpenReturn', 'Hold while a return is open') }), _jsx(CheckboxField, { checked: settings.serviceGuardConfig?.onOpenWarranty !== false, onCheckedChange: (checked) => setSettings({ ...settings, serviceGuardConfig: { ...(settings.serviceGuardConfig ?? { enabled: true, onOpenReturn: true, onOpenWarranty: true, behavior: 'hold', holdDays: 14 }), onOpenWarranty: checked === true } }), label: t('marketing_automation.guards.serviceGuard.onOpenWarranty', 'Hold while a warranty claim is open') }), _jsxs(Select, { value: settings.serviceGuardConfig?.behavior ?? 'hold', onValueChange: (value) => setSettings({ ...settings, serviceGuardConfig: { ...(settings.serviceGuardConfig ?? { enabled: true, onOpenReturn: true, onOpenWarranty: true, behavior: 'hold', holdDays: 14 }), behavior: value } }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.guards.serviceGuard.behavior', 'Service Guard behavior'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "hold", children: t('marketing_automation.guards.serviceGuard.behaviorHold', 'Hold until the case closes') }), _jsx(SelectItem, { value: "skip", children: t('marketing_automation.guards.serviceGuard.behaviorSkip', 'Skip the promotional message') }), _jsx(SelectItem, { value: "exit", children: t('marketing_automation.guards.serviceGuard.behaviorExit', 'Exit the journey') })] })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.guards.serviceGuard.holdDays', 'Maximum hold (days)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 90, value: settings.serviceGuardConfig?.holdDays ?? 14, onChange: (event) => setSettings({ ...settings, serviceGuardConfig: { ...(settings.serviceGuardConfig ?? { enabled: true, onOpenReturn: true, onOpenWarranty: true, behavior: 'hold', holdDays: 14 }), holdDays: Number(event.target.value) } }) })] }), _jsx("p", { className: "text-xs text-muted-foreground", children: t('marketing_automation.guards.serviceGuard.help', 'Transactional, double opt-in and service messages are never held.') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border p-3", children: [_jsx("div", { className: "text-sm font-medium", children: t('marketing_automation.revenue.settingsTitle', 'Revenue attribution') }), _jsxs(Select, { value: settings.attributionConfig?.model ?? 'last_touch', onValueChange: (value) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), model: value } }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.revenue.settingsTitle', 'Revenue attribution'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "first_touch", children: t('marketing_automation.revenue.model.first', 'First-touch') }), _jsx(SelectItem, { value: "last_touch", children: t('marketing_automation.revenue.model.last', 'Last-touch') }), _jsx(SelectItem, { value: "linear", children: t('marketing_automation.revenue.model.linear', 'Linear') })] })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.revenue.emailClickDays', 'Email click window (days)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 90, value: settings.attributionConfig?.emailClickDays ?? 7, onChange: (event) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), emailClickDays: Number(event.target.value) } }) })] }), _jsx(CheckboxField, { checked: settings.attributionConfig?.emailOpenEnabled === true, onCheckedChange: (checked) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), emailOpenEnabled: checked === true } }), label: t('marketing_automation.revenue.emailOpenEnabled', 'Count email opens as a touch') }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.revenue.emailOpenDays', 'Email open window (days)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 30, value: settings.attributionConfig?.emailOpenDays ?? 3, onChange: (event) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), emailOpenDays: Number(event.target.value) } }) })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.revenue.smsClickHours', 'SMS click window (hours)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 168, value: settings.attributionConfig?.smsClickHours ?? 24, onChange: (event) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), smsClickHours: Number(event.target.value) } }) })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.revenue.dealDays', 'Deal window (days)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 180, value: settings.attributionConfig?.dealDays ?? 60, onChange: (event) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), dealDays: Number(event.target.value) } }) })] }), _jsxs("label", { className: "block text-sm", children: [t('marketing_automation.revenue.formDays', 'Form window (days)'), _jsx(Input, { className: "ml-2 w-20", type: "number", min: 1, max: 90, value: settings.attributionConfig?.formDays ?? 30, onChange: (event) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), formDays: Number(event.target.value) } }) })] }), _jsxs(Select, { value: settings.attributionConfig?.revenueMode ?? 'net_paid', onValueChange: (value) => setSettings({ ...settings, attributionConfig: { ...(settings.attributionConfig ?? { model: 'last_touch', emailClickDays: 7, emailOpenEnabled: false, emailOpenDays: 3, smsClickHours: 24, dealDays: 60, formDays: 30, revenueMode: 'net_paid' }), revenueMode: value } }), children: [_jsx(SelectTrigger, { "aria-label": t('marketing_automation.revenue.defaultMode', 'Default revenue mode'), children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "net_paid", children: t('marketing_automation.revenue.mode.net', 'True Net Paid') }), _jsx(SelectItem, { value: "gross_placed", children: t('marketing_automation.revenue.mode.gross', 'Gross Placed') })] })] })] }), _jsx(SectionHeader, { title: t('marketing_automation.settings.title', 'Marketing settings'), help: {
                                title: t('marketing_automation.settings.title', 'Marketing settings'),
                                body: t('marketing_automation.help.settings.page'),
                            } }), _jsxs("div", { className: "space-y-8 xl:columns-2 xl:gap-8 xl:space-y-0 [&>div]:break-inside-avoid xl:[&>div]:mb-8", children: [_jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.productUrl', 'Product links in messages'), help: {
                                                title: t('marketing_automation.settings.productUrl', 'Product links in messages'),
                                                body: t('marketing_automation.help.settings.productUrl'),
                                            } }), _jsx(Label, { htmlFor: "product-url-template", children: t('marketing_automation.settings.productUrlTemplate', 'Product URL template') }), _jsx(Input, { id: "product-url-template", value: settings.productUrlTemplate, placeholder: "https://shop.example/p/{sku}", onChange: (event) => setSettings({ ...settings, productUrlTemplate: event.target.value }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.productUrlHint', 'Must contain {sku}. Recommended products link through it; without it they render as plain names.') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.routing', 'Lead routing'), help: {
                                                title: t('marketing_automation.settings.routing', 'Lead routing'),
                                                body: t('marketing_automation.help.settings.routing'),
                                            } }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.routingHint', 'The "Assign to a sales rep" step gives each new lead to whoever in this pool currently has the fewest.') }), staff.length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.settings.routingNoStaff', 'No assignable staff found in this organization.') })) : (_jsx("div", { className: "space-y-1", children: staff.map((member) => (_jsx(CheckboxField, { label: member.displayName, checked: (settings.leadRoutingUserIds ?? []).includes(member.userId), onCheckedChange: (checked) => setSettings({
                                                    ...settings,
                                                    leadRoutingUserIds: checked
                                                        ? [...new Set([...(settings.leadRoutingUserIds ?? []), member.userId])]
                                                        : (settings.leadRoutingUserIds ?? []).filter((id) => id !== member.userId),
                                                }) }, member.userId))) }))] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.referral', 'Referral links'), help: {
                                                title: t('marketing_automation.settings.referral', 'Referral links'),
                                                body: t('marketing_automation.help.settings.referral'),
                                            } }), _jsx(Label, { htmlFor: "referral-url-template", children: t('marketing_automation.settings.referralUrlTemplate', 'Referral URL template') }), _jsx(Input, { id: "referral-url-template", value: settings.referralUrlTemplate, placeholder: "https://shop.example/r/{code}", onChange: (event) => setSettings({ ...settings, referralUrlTemplate: event.target.value }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.referralUrlHint', 'Must contain {code}. Messages can then print {{referral.url}} as well as {{referral.code}}.') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.experiments', 'A/B tests'), help: {
                                                title: t('marketing_automation.settings.experiments', 'A/B tests'),
                                                body: t('marketing_automation.help.settings.experiments'),
                                            } }), _jsx(Label, { htmlFor: "winner-metric", children: t('marketing_automation.settings.winnerMetric', 'Decide a test on') }), _jsxs(Select, { value: settings.splitWinnerMetric, onValueChange: (value) => setSettings({
                                                ...settings,
                                                splitWinnerMetric: value === 'revenue' ? 'revenue' : 'clicks',
                                            }), children: [_jsx(SelectTrigger, { id: "winner-metric", className: "w-72", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "clicks", children: t('marketing_automation.settings.winnerMetricClicks', 'Clicks per recipient') }), _jsx(SelectItem, { value: "revenue", children: t('marketing_automation.settings.winnerMetricRevenue', 'Revenue per recipient') })] })] }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.winnerMetricHint', 'Clicks are available on every campaign; revenue is the better question, because a variant that collects clicks and sells less would otherwise win. On revenue a verdict waits for orders to be attributable, and is withheld entirely when the lanes earn in different currencies. The same choice governs the suggestion on the results screen and any promotion made for you.') }), _jsx(CheckboxField, { label: t('marketing_automation.settings.autoApply', 'Let a decisive test promote its own winner'), checked: settings.autoApplySplitWinner, onCheckedChange: (checked) => setSettings({ ...settings, autoApplySplitWinner: checked === true }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.autoApplyHint', 'Off by default, because promoting a winner rewrites the campaign. When on, the daily pass promotes a variant only once every lane has twice the usual sample and the winner beats the runner-up by the margin below. It goes through the ordinary save, so it is recorded as a version you can restore, and whoever can manage campaigns gets a notification.') }), _jsx(Label, { htmlFor: "winner-margin", children: t('marketing_automation.settings.autoApplyMargin', 'How much better the winner must be') }), _jsx(Input, { id: "winner-margin", type: "number", step: "0.05", min: "0.05", max: "5", className: "w-32", value: settings.autoApplySplitWinnerMargin, disabled: !settings.autoApplySplitWinner, onChange: (event) => setSettings({
                                                ...settings,
                                                autoApplySplitWinnerMargin: Number(event.target.value),
                                            }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.autoApplyMarginHint', 'A proportion, not percentage points: 0.25 means the winner needs a figure a quarter higher than the runner-up, measured on whichever of the two above decides. 3.0% against 2.9% is a coin toss; 3.0% against 2.0% is a result.') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.value', 'Customer value'), help: {
                                                title: t('marketing_automation.settings.value', 'Customer value'),
                                                body: t('marketing_automation.help.settings.value'),
                                            } }), _jsx(Label, { htmlFor: "value-horizon", children: t('marketing_automation.settings.valueHorizon', 'Projection horizon, in years') }), _jsx(Input, { id: "value-horizon", type: "number", step: "0.5", min: "0.5", max: "5", className: "w-32", value: settings.valueHorizonYears, onChange: (event) => setSettings({ ...settings, valueHorizonYears: Number(event.target.value) }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.valueHorizonHint', 'How far ahead the projected value on a customer profile looks, assuming they keep buying at their own pace. Shorter suits a shop selling something people replace rarely.') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.suppression', 'Suppression list'), help: {
                                                title: t('marketing_automation.settings.suppression', 'Suppression list'),
                                                body: t('marketing_automation.help.settings.suppression'),
                                            } }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.suppressionHint', 'A CSV of email addresses from the tool you are leaving. Every address that matches a customer here is recorded as unsubscribed, with your reason on it. It can only take people OFF the list: a CSV is not consent, so there is no way to import anybody as subscribed.') }), _jsx(Label, { htmlFor: "suppression-reason", children: t('marketing_automation.settings.suppressionReason', 'Where this list came from') }), _jsx(Input, { id: "suppression-reason", value: importReason, placeholder: t('marketing_automation.settings.suppressionReasonPlaceholder', 'Unsubscribes exported from our previous tool'), onChange: (event) => setImportReason(event.target.value) }), _jsx(Input, { id: "suppression-file", type: "file", accept: ".csv,text/csv,text/plain", disabled: importing, onChange: (event) => {
                                                const file = event.target.files?.[0] ?? null;
                                                // The input is reset so choosing the same file twice runs twice — a retry after fixing the reason.
                                                event.target.value = '';
                                                if (file)
                                                    void importSuppressionList(file);
                                            } }), importing ? _jsx(Spinner, {}) : null, importResult ? (_jsxs("div", { className: "text-xs text-muted-foreground", children: [t('marketing_automation.settings.suppressionResult', 'Suppressed {suppressed}. {already} were already unsubscribed. {unmatched} addresses matched no customer here, and {skipped} rows held no address.')
                                                    .replace('{suppressed}', String(importResult.suppressed))
                                                    .replace('{already}', String(importResult.alreadySuppressed))
                                                    .replace('{unmatched}', String(importResult.unmatched))
                                                    .replace('{skipped}', String(importResult.skipped)), importResult.truncated
                                                    ? ` ${t('marketing_automation.settings.suppressionTruncated', 'The file was longer than one import applies — upload the rest separately.')}`
                                                    : '', importResult.unmatchedSample.length > 0 ? (_jsx("div", { className: "mt-1 font-mono", children: importResult.unmatchedSample.join(', ') })) : null] })) : null] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.voice', 'Brand voice'), help: {
                                                title: t('marketing_automation.settings.voice', 'Brand voice'),
                                                body: t('marketing_automation.help.settings.voice'),
                                            } }), _jsx(Label, { htmlFor: "brand-voice", children: t('marketing_automation.settings.voiceLabel', 'How this shop writes') }), _jsx(Textarea, { id: "brand-voice", rows: 4, value: settings.brandVoice, placeholder: t('marketing_automation.settings.voicePlaceholder', 'Warm and direct. Never pushy, no exclamation marks. We say “delivery”, not “shipping”.'), onChange: (event) => setSettings({ ...settings, brandVoice: event.target.value }) }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.voiceHint', 'Handed to the model whenever somebody drafts a message with AI, so every draft sounds like the same brand.') })] }), _jsxs("div", { className: "space-y-2 rounded-md border border-border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.settings.tiers', 'Loyalty tiers'), help: {
                                                title: t('marketing_automation.settings.tiers', 'Loyalty tiers'),
                                                body: t('marketing_automation.help.settings.tiers'),
                                            } }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.settings.tiersHint', 'A tier is the highest ladder step the lead score has reached. Derived, never stored.') }), _jsx("div", { className: "space-y-2", children: settings.loyaltyTiers.map((tier, index) => (_jsxs("div", { className: "flex items-end gap-2", children: [_jsx(TierMedal, { rank: index, className: "mb-2.5" }), _jsxs("div", { className: "flex-1 space-y-1", children: [_jsx(Label, { htmlFor: `tier-key-${index}`, children: t('marketing_automation.settings.tierKey', 'Tier') }), _jsx(Input, { id: `tier-key-${index}`, value: tier.key, onChange: (event) => updateTier(index, { key: event.target.value }) })] }), _jsxs("div", { className: "w-32 space-y-1", children: [_jsx(Label, { htmlFor: `tier-points-${index}`, children: t('marketing_automation.settings.tierPoints', 'From points') }), _jsx(Input, { id: `tier-points-${index}`, type: "number", value: String(tier.minPoints), onChange: (event) => updateTier(index, { minPoints: Number(event.target.value) }) })] }), _jsx(Button, { variant: "outline", onClick: () => setSettings({
                                                            ...settings,
                                                            loyaltyTiers: settings.loyaltyTiers.filter((_, position) => position !== index),
                                                        }), children: t('marketing_automation.action.removeNode', 'Remove') })] }, `tier-${index}`))) }), _jsx(Button, { variant: "outline", onClick: () => setSettings({
                                                ...settings,
                                                loyaltyTiers: [...settings.loyaltyTiers, { key: '', minPoints: 0 }],
                                            }), children: t('marketing_automation.settings.addTier', 'Add a tier') })] })] }), _jsx(TimezoneQuietHoursPanel, {}), _jsx(FatigueGovernancePanel, {}), _jsx(InvoiceGuardPanel, {}), _jsx("div", { children: _jsx(Button, { disabled: saving, onClick: () => void save(), children: saving ? _jsx(Spinner, {}) : t('marketing_automation.action.save', 'Save') }) })] }), ConfirmDialogElement] }) }));
}
