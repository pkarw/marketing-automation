"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { KpiCard } from "@open-mercato/ui/backend/charts";
import { HelpTip } from "@open-mercato/ui/backend/HelpTip";
import { ErrorMessage, LoadingMessage, RecordNotFoundState } from "@open-mercato/ui/backend/detail";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useLocale, useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
import { TierMedal } from "../../../../components/TierMedal.js";
import { RecordRow } from "../../../../components/RecordRow.js";
import { CustomerTimeline } from "../../../../components/CustomerTimeline.js";
import { RUN_STATUS_VARIANTS } from "../../../../components/runStatus.js";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { readApiErrorField } from "../../../../components/apiError.js";
/**
 * The customer profile: one screen for everything this module knows about one person.
 *
 * Read-only on purpose. Every number here is derived — the score from its ledger, the tier from the
 * score, the aggregates from orders — so there is nothing on this page that could be edited without
 * editing the thing it is derived from.
 */
export default function CustomerProfilePage({ params }) {
    const t = useT();
    const locale = useLocale();
    /**
     * Rounded, because these are averages and rates rather than stored amounts.
     *
     * An average order value is a division, so it arrives as `443.3333333333333` and was printed that way —
     * thirteen decimal places of a number that is accurate to the penny at best. Two places is what money has;
     * the same formatter rounds the orders-a-year rate, which is a division for the same reason.
     */
    const formatRounded = React.useCallback((amount) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount), [locale]);
    const runMutation = useMarketingMutation('customers');
    const customerId = typeof params?.id === 'string' ? params.id : '';
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [profile, setProfile] = React.useState(null);
    const [state, setState] = React.useState('loading');
    const [busy, setBusy] = React.useState(false);
    const [consentReason, setConsentReason] = React.useState('');
    const [consentBusy, setConsentBusy] = React.useState(false);
    /** Bumped to re-read the profile, rather than duplicating the fetch the effect below already owns. */
    const [refreshToken, setRefreshToken] = React.useState(0);
    const [explainCampaignId, setExplainCampaignId] = React.useState('');
    /**
     * The campaigns this question can be asked about, by name.
     *
     * The field was a text input labelled "Campaign id", styled in monospace for a uuid — a value nobody
     * reading a customer's profile has to hand. The inbound-hooks screen already offers campaigns as a list of
     * names from this same endpoint; this is that, moved.
     */
    const [campaigns, setCampaigns] = React.useState([]);
    const [explanation, setExplanation] = React.useState(null);
    const [explaining, setExplaining] = React.useState(false);
    /**
     * Answers "why didn't they get it?" for one campaign and this customer.
     *
     * Asked here because this is the screen somebody is already looking at when the question arrives. The endpoint
     * asks the engine's own gates in the engine's own order, so the answer is what a send would actually do.
     */
    const explainDelivery = async () => {
        const campaignId = explainCampaignId.trim();
        if (!campaignId)
            return;
        setExplaining(true);
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/explain`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ subjectEntityId: customerId }),
            });
            setExplanation(response.result ?? null);
        }
        catch {
            flash(t('marketing_automation.explain.failed', 'That campaign could not be explained for this customer.'), 'error');
            setExplanation(null);
        }
        finally {
            setExplaining(false);
        }
    };
    /**
     * Writes down a decision the customer gave to a person.
     *
     * Goes through the endpoint rather than touching consent here, so the change is recorded with source
     * `operator`, appended to the trail, and logged with who did it — the three things that make it defensible.
     */
    const recordConsentDecision = async (state) => {
        setConsentBusy(true);
        try {
            // optimistic-lock-exempt: this records a consent DECISION, not an edit of a record this screen holds —
            // there is no version on the page to send. Two operators recording "unsubscribed" converge on the same
            // state, and when they disagree the consent TRAIL keeps both entries with who did which, which is the
            // answer a version token could not give. The other calls on this page are POST actions (export, erase,
            // explain), which cannot lose an update because they overwrite no field.
            await runMutation(() => apiCallOrThrow(`/api/marketing_automation/customers/${customerId}/consent`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ channel: 'email', state, reason: consentReason.trim() }),
            }));
            setConsentReason('');
            flash(t('marketing_automation.profile.consent.recorded', 'Recorded, with your name against it.'), 'success');
            setRefreshToken((token) => token + 1);
        }
        catch {
            flash(t('marketing_automation.profile.consent.failed', 'That consent change could not be recorded.'), 'error');
        }
        finally {
            setConsentBusy(false);
        }
    };
    /**
     * Applies the current score rules to this customer now, instead of waiting for the background pass.
     *
     * What an operator reaches for right after editing a rule: the answer to "does it do what I meant for THIS
     * person". A second press with nothing changed writes nothing, and says so.
     */
    const recalculateScore = async () => {
        setBusy(true);
        try {
            // Guarded: it reads like a recalculation and it is a write — the rules are applied and ledger
            // entries are created. It was exempted from the guard as read-only on the strength of the name.
            const response = await runMutation(() => apiCallOrThrow(`/api/marketing_automation/customers/${customerId}/rescore`, { method: 'POST' }));
            const delta = response.result?.delta ?? 0;
            flash(response.result?.changed
                ? t('marketing_automation.profile.rescored', 'Score rules applied: {delta} points.')
                    .replace('{delta}', delta > 0 ? `+${delta}` : String(delta))
                : t('marketing_automation.profile.rescoreUnchanged', 'Score rules already up to date.'), 'success');
            setRefreshToken((token) => token + 1);
        }
        catch (error) {
            const code = readApiErrorField(error, 'code');
            flash(code === 'marketing_automation.errors.subjectErased'
                ? t('marketing_automation.errors.subjectErased', 'This customer\'s marketing data was erased, so score rules no longer apply to them.')
                : t('marketing_automation.profile.rescoreFailed', 'Could not recalculate the score.'), 'error');
        }
        finally {
            setBusy(false);
        }
    };
    /**
     * Hands the person their data as a file.
     *
     * Downloaded rather than rendered: it is a subject access response, which somebody has to be able to send
     * on, and a screen full of JSON is not a thing you can forward to whoever asked.
     */
    const exportData = async () => {
        setBusy(true);
        try {
            const response = await apiCallOrThrow(`/api/marketing_automation/customers/${customerId}/gdpr`);
            const blob = new Blob([JSON.stringify(response.result ?? {}, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `marketing-data-${customerId}.json`;
            /**
             * In the document, and revoked on the next tick.
             *
             * An anchor outside the document does not reliably start a download, and revoking the URL in the same
             * turn as the click races the browser starting it: the subject access response then silently failed to
             * save, which is the one download in this module somebody is legally waiting for.
             */
            anchor.style.display = 'none';
            document.body.appendChild(anchor);
            anchor.click();
            window.setTimeout(() => {
                anchor.remove();
                URL.revokeObjectURL(url);
            }, 0);
        }
        catch {
            flash(t('marketing_automation.gdpr.exportFailed', 'Could not export the data.'), 'error');
        }
        finally {
            setBusy(false);
        }
    };
    const eraseData = async () => {
        const confirmed = await confirm({
            text: t('marketing_automation.gdpr.confirmErase', 'Erase this customer marketing data? Their campaign history stays as anonymous rows so past totals remain correct, and their unsubscribe is kept so they are never mailed again.'),
            variant: 'destructive',
        });
        if (!confirmed)
            return;
        setBusy(true);
        try {
            await runMutation(() => apiCallOrThrow(`/api/marketing_automation/customers/${customerId}/gdpr`, {
                method: 'POST',
                body: JSON.stringify({ confirm: 'erase' }),
                headers: { 'content-type': 'application/json' },
            }));
            flash(t('marketing_automation.gdpr.erased', 'The marketing data has been erased.'), 'success');
            // Reloaded rather than patched: the profile is now a different thing and showing the old numbers
            // beside a success message would suggest the erasure did not work.
            window.location.reload();
        }
        catch {
            flash(t('marketing_automation.gdpr.eraseFailed', 'Could not erase the data.'), 'error');
        }
        finally {
            setBusy(false);
        }
    };
    /**
     * The campaign list for the question above, fetched once.
     *
     * Separate from the profile load on purpose: a failure here costs the dropdown its options and must not
     * take the whole profile down with it, so it sets no error state and reports nothing. An empty list reads
     * as "no campaigns", which is also what an unauthorised caller sees — and both are true enough for a
     * control that is optional to this screen.
     */
    React.useEffect(() => {
        let cancelled = false;
        void (async () => {
            const response = await apiCall('/api/marketing_automation/campaigns?pageSize=100').catch(() => null);
            if (cancelled || !response?.ok)
                return;
            setCampaigns((response.result?.items ?? []).flatMap((item) => (typeof item.id === 'string' && typeof item.name === 'string' ? [{ id: item.id, name: item.name }] : [])));
        })();
        return () => { cancelled = true; };
    }, []);
    React.useEffect(() => {
        if (!customerId)
            return;
        let cancelled = false;
        void (async () => {
            try {
                const response = await apiCall(`/api/marketing_automation/customers/${customerId}/profile`);
                if (cancelled)
                    return;
                if (response.status === 404) {
                    setState('missing');
                    return;
                }
                if (!response.ok || !response.result) {
                    setState('error');
                    return;
                }
                setProfile(response.result);
                setState('ready');
            }
            catch {
                if (!cancelled)
                    setState('error');
            }
        })();
        return () => { cancelled = true; };
    }, [customerId, refreshToken]);
    if (state === 'loading') {
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('marketing_automation.profile.loading', 'Loading the profile…') }) }) });
    }
    if (state === 'missing') {
        return (_jsx(Page, { children: _jsx(PageBody, { children: _jsx(RecordNotFoundState, { label: t('marketing_automation.profile.notFound', 'This customer no longer exists.'), backHref: "/backend/marketing/campaigns", backLabel: t('marketing_automation.list.title', 'Campaigns') }) }) }));
    }
    if (state === 'error' || !profile) {
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(ErrorMessage, { label: t('marketing_automation.profile.loadFailed', 'Could not load the profile.') }) }) });
    }
    const tierLabel = profile.score.tier
        ? t(`marketing_automation.tier.${profile.score.tier}`, profile.score.tier)
        : t('marketing_automation.profile.noTier', 'No tier yet');
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [ConfirmDialogElement, _jsxs("div", { className: "mb-4", children: [_jsx(SectionHeader, { title: profile.customer.displayName ?? t('marketing_automation.profile.unnamed', 'Unnamed customer'), action: (_jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", disabled: busy, onClick: () => void recalculateScore(), children: t('marketing_automation.profile.rescore', 'Recalculate score') }), _jsx(Button, { variant: "outline", disabled: busy, onClick: () => void exportData(), children: t('marketing_automation.gdpr.export', 'Export data') }), _jsx(Button, { variant: "outline", disabled: busy, onClick: () => void eraseData(), children: t('marketing_automation.gdpr.erase', 'Erase data') })] })) }), _jsx("div", { className: "text-sm text-muted-foreground", children: profile.customer.email ?? '—' })] }), _jsxs("div", { className: "mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4", children: [_jsx(KpiCard, { title: t('marketing_automation.profile.kpi.score', 'Lead score'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.score', 'Lead score'), body: t('marketing_automation.help.profile.kpi.score', 'The sum of every entry in this person\u2019s score ledger, never a stored number \u2014 that is what stops a step delivered twice from awarding twice. The tier underneath is derived from the score, so it cannot be stale.') })), value: profile.score.points, footer: _jsxs("span", { className: "inline-flex items-center gap-1", children: [_jsx(TierMedal, { rank: profile.score.tierRank }), tierLabel, profile.score.pointsToNext !== null ? (_jsxs(_Fragment, { children: [' — ', t('marketing_automation.profile.pointsToNext', '{count} to the next tier')
                                                .replace('{count}', String(profile.score.pointsToNext))] })) : null] }) }), profile.orders ? (_jsxs(_Fragment, { children: [_jsx(KpiCard, { title: t('marketing_automation.profile.kpi.orders', 'Orders'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.orders', 'Orders'), body: t('marketing_automation.help.profile.kpi.orders', 'How many orders they have placed and how long since the last one, read from the sales module. On an installation without it this tile has nothing to report.') })), value: profile.orders.count, footer: _jsx("span", { children: profile.orders.daysSinceLast === null
                                            ? t('marketing_automation.profile.neverOrdered', 'Never ordered')
                                            : t('marketing_automation.profile.daysSinceLast', 'Last order {count} days ago')
                                                .replace('{count}', String(profile.orders.daysSinceLast)) }) }), _jsx(KpiCard, { title: t('marketing_automation.profile.kpi.spend', 'Lifetime spend'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.spend', 'Lifetime spend'), body: t('marketing_automation.help.profile.kpi.spend', 'Everything they have spent, with where that puts them among this shop\u2019s OWN buyers rather than against a fixed threshold. The per-order figure is an average, so it is rounded.') })), value: profile.orders.totalGross, footer: _jsx("span", { children: profile.value?.grossPercentile === undefined
                                            ? (profile.orders.averageGross === null
                                                ? null
                                                : t('marketing_automation.profile.averageOrder', '{amount} per order')
                                                    .replace('{amount}', formatRounded(profile.orders.averageGross)))
                                            : t('marketing_automation.profile.spendPercentile', 'Top {share}% of buyers · {amount} per order')
                                                .replace('{share}', String(100 - profile.value.grossPercentile))
                                                .replace('{amount}', formatRounded(profile.value.averageOrderGross)) }) })] })) : (_jsx(KpiCard, { title: t('marketing_automation.profile.kpi.orders', 'Orders'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.orders', 'Orders'), body: t('marketing_automation.help.profile.kpi.orders', 'How many orders they have placed and how long since the last one, read from the sales module. On an installation without it this tile has nothing to report.') })), value: null, footer: _jsx("span", { children: t('marketing_automation.profile.noSalesModule', 'No sales module installed') }) })), _jsx(KpiCard, { title: t('marketing_automation.profile.kpi.categories', 'Buys from'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.categories', 'Buys from'), body: t('marketing_automation.help.profile.kpi.categories', 'The product categories they have bought from. A category is read from the catalogue rather than from the order, because it is a current classification while a sku is a historical fact.') })), 
                            // Null, not zero, without the modules: `KpiCard` renders an absent value as absent, and "we cannot
                            // see what they buy" is not the same claim as "they buy from nothing".
                            value: profile.orders ? profile.orders.categories.length : null, footer: _jsx("span", { children: !profile.orders
                                    ? t('marketing_automation.profile.noSalesModule', 'No sales module installed')
                                    : profile.orders.categories.length > 0
                                        ? profile.orders.categories.slice(0, 4).join(', ')
                                        : t('marketing_automation.profile.noCategories', 'No categorised purchases yet') }) }), _jsx(KpiCard, { title: t('marketing_automation.profile.kpi.rfm', 'RFM'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.rfm', 'RFM'), body: t('marketing_automation.help.profile.kpi.rfm', 'Recency, frequency and spend, each scored 1\u20135 against this shop\u2019s own buyers rather than fixed day counts: \u201cbought in the last 30 days\u201d is excellent for coffee and meaningless for mattresses.\n\nBelow a minimum number of buyers nothing is scored, and somebody who has never bought scores nothing rather than 1-1-1 \u2014 which would read as the worst customer in the shop.') })), 
                            /* The sortable number is the total out of 15; the three digits an operator actually reads are
                               spelled out underneath, because a card cannot show both as its headline. */
                            value: profile.rfm ? profile.rfm.total : null, formatValue: (value) => `${value} / 15`, footer: _jsx("span", { children: profile.rfm
                                    ? `${profile.rfm.cell} · ${t('marketing_automation.profile.rfmBreakdown', 'recency {r} · frequency {f} · spend {m}, out of 5')
                                        .replace('{r}', String(profile.rfm.recency))
                                        .replace('{f}', String(profile.rfm.frequency))
                                        .replace('{m}', String(profile.rfm.monetary))}`
                                    : t('marketing_automation.profile.noRfm', 'Not scored: either this customer has not ordered, or the shop has too few buyers to rank against yet.') }) }), _jsx(KpiCard, { title: t('marketing_automation.profile.kpi.projectedValue', 'Projected value'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.projectedValue', 'Projected value'), body: t('marketing_automation.help.profile.kpi.projectedValue', 'A projection from the pace this customer actually buys at. It needs a second order first: one purchase is not a rate, and projecting from it ranks a one-off big spender above somebody who buys every month.\n\nThe pace is measured from their first order to now, so two orders in one week followed by two years of silence do not read as a hundred a year for ever.') })), value: profile.value?.projectedHorizonGross ?? null, footer: _jsx("span", { children: profile.value?.ordersPerYear === undefined
                                    ? t('marketing_automation.profile.noProjection', 'Needs a second order before a rate can be read')
                                    : t('marketing_automation.profile.projectionBasis', '{rate} orders a year at this pace')
                                        .replace('{rate}', formatRounded(profile.value.ordersPerYear)) }) }), _jsx(KpiCard, { title: t('marketing_automation.profile.kpi.nps', 'Latest NPS'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.nps', 'Latest NPS'), body: t('marketing_automation.help.profile.kpi.nps', 'The last score they gave, 0 to 10, with the band it falls in. A missing answer is never stored as 0 \u2014 0 is a valid score and the worst one.') })), value: profile.nps ? profile.nps.score : null, footer: _jsx("span", { children: profile.nps
                                    ? `${t(`marketing_automation.nps.band.${profile.nps.band}`, profile.nps.band)} · ${formatDateTime(profile.nps.answeredAt)}`
                                    : t('marketing_automation.profile.noNps', 'Never answered a survey') }) }), _jsx(KpiCard, { title: t('marketing_automation.profile.kpi.messages', 'Messages sent'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.profile.kpi.messages', 'Messages sent'), body: t('marketing_automation.help.profile.kpi.messages', 'What we sent them and what they did with it. Opens and clicks are counted in distinct runs, not in events, so one person opening the same message four times is one.\n\n\u201cQuiet for N days\u201d runs from their last open or click \u2014 or, for somebody who has never opened anything, from the first message we sent.') })), value: profile.messages.sent, footer: _jsxs("span", { children: [t('marketing_automation.profile.engagement', '{opened} opened · {clicked} clicked')
                                        .replace('{opened}', String(profile.messages.opened))
                                        .replace('{clicked}', String(profile.messages.clicked)), profile.messages.daysSinceEngaged === null
                                        ? null
                                        : ` · ${t('marketing_automation.profile.silentFor', 'quiet for {days} days')
                                            .replace('{days}', String(profile.messages.daysSinceEngaged))}`] }) })] }), _jsxs("div", { className: "mb-6 grid items-start gap-4 lg:grid-cols-2", children: [_jsxs("div", { className: "rounded-lg border bg-card p-4 lg:col-span-2", children: [_jsx(SectionHeader, { title: t('marketing_automation.explain.title', 'Why did they not get a campaign?'), help: {
                                        title: t('marketing_automation.explain.title', 'Why did they not get a campaign?'),
                                        body: t('marketing_automation.help.profile.explain'),
                                    } }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.explain.hint', 'Asks every gate the engine asks, in the order it asks them, and names the one that decided.') }), _jsxs("div", { className: "mt-2 flex flex-wrap items-end gap-2", children: [_jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "explain-campaign", children: t('marketing_automation.explain.campaign', 'Campaign') }), _jsxs(Select, { value: explainCampaignId || undefined, onValueChange: setExplainCampaignId, children: [_jsx(SelectTrigger, { id: "explain-campaign", className: "w-80", children: _jsx(SelectValue, { placeholder: t('marketing_automation.hooks.pickCampaign', 'Pick a campaign') }) }), _jsx(SelectContent, { children: campaigns.map((campaign) => (_jsx(SelectItem, { value: campaign.id, children: campaign.name }, campaign.id))) })] })] }), _jsx(Button, { variant: "outline", size: "sm", disabled: explaining || explainCampaignId.trim().length === 0, onClick: () => void explainDelivery(), children: explaining ? _jsx(Spinner, {}) : t('marketing_automation.explain.ask', 'Explain') })] }), explanation ? (_jsxs("div", { className: "mt-2 space-y-1 rounded-sm border border-border p-2", children: [_jsx("div", { className: "text-sm font-medium text-foreground", children: explanation.wouldSend
                                                ? t('marketing_automation.explain.wouldSend', 'This customer would receive it right now.')
                                                : explanation.decidedBy === 'campaignDisabled'
                                                    ? t('marketing_automation.explain.wouldNotDisabled', 'They would not receive it right now — the campaign is switched off.')
                                                    : t('marketing_automation.explain.wouldNot', 'They would not receive it right now — {gate} decided.')
                                                        .replace('{gate}', t(`marketing_automation.explain.gate.${explanation.decidedBy}`, explanation.decidedBy ?? '—')) }), (explanation.gates ?? []).map((gate) => (_jsxs("div", { className: "flex items-baseline justify-between gap-2 text-xs", children: [_jsx("span", { className: gate.decisive ? 'font-medium text-foreground' : 'text-muted-foreground', children: t(`marketing_automation.explain.gate.${gate.gate}`, gate.gate) }), _jsx(StatusBadge, { variant: gate.outcome === 'pass' ? 'success' : gate.outcome === 'defer' ? 'warning' : 'error', children: t(`marketing_automation.explain.outcome.${gate.outcome}`, gate.outcome) })] }, gate.gate)))] })) : null] }), _jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.consent', 'Marketing consent'), help: {
                                        title: t('marketing_automation.profile.consent', 'Marketing consent'),
                                        body: t('marketing_automation.help.profile.consent'),
                                    } }), _jsx(StatusBadge, { variant: profile.consent.email === 'unsubscribed' ? 'error' : profile.consent.email === 'subscribed' ? 'success' : 'neutral', children: profile.consent.email === 'unsubscribed'
                                        ? t('marketing_automation.profile.consent.unsubscribed', 'Unsubscribed from email')
                                        : profile.consent.email === 'subscribed'
                                            ? t('marketing_automation.profile.consent.subscribed', 'Subscribed to email')
                                            : t('marketing_automation.profile.consent.unrecorded', 'No email preference recorded') }), _jsxs("div", { className: "mt-2 flex flex-wrap items-end gap-2", children: [_jsxs("div", { className: "space-y-1", children: [_jsx(Label, { htmlFor: "consent-reason", children: t('marketing_automation.profile.consent.reason', 'Why (recorded with the change)') }), _jsx(Input, { id: "consent-reason", className: "w-72", value: consentReason, placeholder: t('marketing_automation.profile.consent.reasonPlaceholder', 'Asked on the phone'), onChange: (event) => setConsentReason(event.target.value) })] }), _jsx(Button, { variant: "outline", size: "sm", disabled: consentBusy || consentReason.trim().length === 0, onClick: () => void recordConsentDecision('unsubscribed'), children: t('marketing_automation.profile.consent.recordUnsubscribe', 'Record unsubscribe') }), _jsx(Button, { variant: "outline", size: "sm", disabled: consentBusy || consentReason.trim().length === 0, onClick: () => void recordConsentDecision('subscribed'), children: t('marketing_automation.profile.consent.recordSubscribe', 'Record consent') })] })] }), (profile.watches ?? []).length > 0 ? (_jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.watches', 'Waiting for a price drop'), count: (profile.watches ?? []).length, help: {
                                        title: t('marketing_automation.profile.watches', 'Waiting for a price drop'),
                                        body: t('marketing_automation.help.profile.watches'),
                                    } }), _jsx("ul", { className: "space-y-1", children: (profile.watches ?? []).map((watch) => (_jsxs(RecordRow, { children: [_jsx("span", { className: "font-mono text-xs text-foreground", children: watch.sku }), _jsxs("span", { className: "flex shrink-0 items-center gap-2 text-xs text-muted-foreground", children: [_jsx("span", { className: "tabular-nums", children: watch.watchedPriceGross
                                                            ? `${watch.watchedPriceGross} ${watch.currencyCode}`
                                                            : t('marketing_automation.profile.watchNoReference', 'no price when they started') }), _jsx("span", { "aria-hidden": "true", children: "\u2192" }), _jsx("span", { className: "tabular-nums font-medium text-foreground", children: watch.currentPriceGross
                                                            ? `${watch.currentPriceGross} ${watch.currencyCode}`
                                                            : t('marketing_automation.profile.watchNoPrice', 'not on sale') })] })] }, watch.sku))) })] })) : null, _jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.referral', 'Referrals'), help: {
                                        title: t('marketing_automation.profile.referral', 'Referrals'),
                                        body: t('marketing_automation.help.profile.referral'),
                                    } }), profile.referral?.code ? (_jsxs("div", { className: "space-y-1 text-sm", children: [_jsxs("div", { className: "flex items-baseline gap-2", children: [_jsx("span", { className: "font-mono text-foreground", children: profile.referral.code }), profile.referral.url ? (_jsx("a", { className: "text-xs underline text-muted-foreground", href: profile.referral.url, children: t('marketing_automation.profile.referralLink', 'Shared link') })) : null] }), _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.profile.referralCounts', '{claimed} used the code · {converted} went on to buy')
                                                .replace('{claimed}', String(profile.referral.claimed))
                                                .replace('{converted}', String(profile.referral.converted)) })] })) : (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.profile.noReferralCode', 'No referral code yet — a campaign step issues one.') })), profile.referral?.referredBy ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.profile.referredBy', 'Referred by another customer ({status})')
                                        .replace('{status}', t(`marketing_automation.referral.status.${profile.referral.referredBy.status}`, profile.referral.referredBy.status)) })) : null] }), _jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.recommendations', 'What the next message would offer'), count: (profile.recommendations ?? []).length, help: {
                                        title: t('marketing_automation.profile.recommendations', 'What the next message would offer'),
                                        body: t('marketing_automation.help.profile.recommendations'),
                                    } }), (profile.recommendations ?? []).length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.profile.noRecommendations', 'Nothing to recommend yet — there are no orders to learn from.') })) : (_jsx("ul", { className: "space-y-1", children: (profile.recommendations ?? []).map((item) => (_jsxs(RecordRow, { children: [_jsx("span", { className: "truncate text-foreground", children: item.name }), _jsxs("span", { className: "flex shrink-0 items-center gap-2", children: [_jsx("span", { className: "font-mono text-xs text-muted-foreground", children: item.sku }), _jsx(StatusBadge, { variant: item.source === 'affinity' ? 'info' : 'neutral', children: item.source === 'affinity'
                                                            ? t('marketing_automation.profile.recommendationSource.affinity', 'Bought together')
                                                            : t('marketing_automation.profile.recommendationSource.bestSeller', 'Best seller') })] })] }, item.sku))) }))] }), profile.preference && (profile.preference.maxPerWeek !== null || profile.preference.pausedUntil || profile.preference.locale) ? (_jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.preference', 'What they asked for'), help: {
                                        title: t('marketing_automation.profile.preference', 'What they asked for'),
                                        body: t('marketing_automation.help.profile.preference'),
                                    } }), _jsxs("div", { className: "space-y-1 text-sm text-muted-foreground", children: [profile.preference.maxPerWeek !== null ? (_jsx("div", { children: t('marketing_automation.profile.preferenceCap', 'At most {count} messages a week')
                                                .replace('{count}', String(profile.preference.maxPerWeek)) })) : null, profile.preference.pausedUntil ? (_jsx("div", { children: t('marketing_automation.profile.preferencePaused', 'Paused until {date}')
                                                .replace('{date}', formatDateTime(profile.preference.pausedUntil) ?? profile.preference.pausedUntil) })) : null, profile.preference.locale ? (_jsx("div", { children: t('marketing_automation.profile.preferenceLocale', 'Writes to them in {locale}')
                                                .replace('{locale}', profile.preference.locale) })) : null] })] })) : null, (profile.segments ?? []).length > 0 ? (_jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.segments', 'Segments'), count: (profile.segments ?? []).length, help: {
                                        title: t('marketing_automation.profile.segments', 'Segments'),
                                        body: t('marketing_automation.help.profile.segments'),
                                    } }), _jsx("div", { className: "flex flex-wrap gap-1", children: (profile.segments ?? []).map((segment) => (_jsx("span", { className: "rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground", children: segment }, segment))) })] })) : null, profile.tags.length > 0 ? (_jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.tags', 'Tags'), help: {
                                        title: t('marketing_automation.profile.tags', 'Tags'),
                                        body: t('marketing_automation.help.profile.tags'),
                                    } }), _jsx("div", { className: "flex flex-wrap gap-1", children: profile.tags.map((tag) => (_jsx("span", { className: "rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground", children: tag }, tag))) })] })) : null, _jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.scoreHistory', 'Recent score changes'), count: profile.recentScoreEntries.length, help: {
                                        title: t('marketing_automation.profile.scoreHistory', 'Recent score changes'),
                                        body: t('marketing_automation.help.profile.scoreHistory'),
                                    } }), profile.recentScoreEntries.length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.profile.noScoreEntries', 'No points awarded yet.') })) : (_jsx("ul", { className: "space-y-1", children: profile.recentScoreEntries.map((entry) => (_jsxs(RecordRow, { children: [_jsxs("span", { className: "text-foreground", children: [_jsx("span", { className: "tabular-nums font-medium", children: entry.points > 0 ? `+${entry.points}` : entry.points }), entry.source === 'rule' ? (_jsxs("span", { className: "text-muted-foreground", children: [" \u2014 ", t('marketing_automation.profile.scoreSource.rule', 'Score rules')] })) : null, entry.reason ? _jsxs("span", { className: "text-muted-foreground", children: [" \u2014 ", entry.reason] }) : null] }), _jsx("span", { className: "shrink-0 text-xs text-muted-foreground", children: formatDateTime(entry.occurredAt) })] }, entry.id))) }))] }), _jsxs("div", { className: "rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.profile.recentRuns', 'Recent campaign runs'), count: profile.recentRuns.length, help: {
                                        title: t('marketing_automation.profile.recentRuns', 'Recent campaign runs'),
                                        body: t('marketing_automation.help.profile.recentRuns'),
                                    } }), profile.recentRuns.length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.profile.noRuns', 'This customer has not entered a campaign yet.') })) : (_jsx("ul", { className: "space-y-1", children: profile.recentRuns.map((run) => (_jsxs(RecordRow, { children: [_jsx("a", { className: "truncate text-foreground underline", href: `/backend/marketing/campaigns/${run.campaignId}/runs`, children: run.triggerLabelKey ? t(run.triggerLabelKey, run.triggerEventId) : run.triggerEventId }), _jsxs("span", { className: "flex shrink-0 items-center gap-2", children: [_jsx(StatusBadge, { variant: RUN_STATUS_VARIANTS[run.status] ?? 'neutral', dot: true, children: t(`marketing_automation.runs.status.${run.status}`, run.status) }), _jsx("span", { className: "text-xs text-muted-foreground", children: formatDateTime(run.startedAt) })] })] }, run.id))) }))] })] }), _jsxs("div", { className: "mb-6 rounded-lg border bg-card p-4", children: [_jsx(SectionHeader, { title: t('marketing_automation.timeline.title', 'What happened'), help: {
                                title: t('marketing_automation.timeline.title', 'What happened'),
                                body: t('marketing_automation.help.profile.timeline', 'Everything this module recorded about this person, newest first: campaigns they entered, messages sent or held back, opens and clicks, points, consent changes, survey answers and referrals. It is assembled from the rows that already record each of those, so it cannot disagree with the screens that count them.'),
                            } }), _jsx(CustomerTimeline, { customerId: customerId })] })] }) }));
}
