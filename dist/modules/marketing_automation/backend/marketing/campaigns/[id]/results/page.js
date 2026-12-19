"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { campaignTabs, MarketingSubNav } from "../../../../../components/MarketingSubNav.js";
import { KpiCard, LineChart } from "@open-mercato/ui/backend/charts";
import { HelpTip } from "@open-mercato/ui/backend/HelpTip";
import { ErrorMessage, LoadingMessage } from "@open-mercato/ui/backend/detail";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { Button } from "@open-mercato/ui/primitives/button";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@open-mercato/ui/primitives/table";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { extractOptimisticLockConflict } from "@open-mercato/ui/backend/utils/optimisticLock";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useLockedMarketingMutation } from "../../../../../components/useMarketingMutation.js";
import { FunnelChart } from "../../../../../components/FunnelChart.js";
import { BanditPanel } from "../../../../../components/BanditPanel.js";
function formatRate(rate) {
    return rate === null ? '—' : `${(rate * 100).toFixed(1)}%`;
}
/**
 * Money with its currency, or a dash.
 *
 * Never a bare number: a lane's figure is meaningless without the code beside it, and null means nothing has
 * been attributed yet rather than that nothing was earned.
 */
function formatMoney(amount, currencyCode) {
    if (amount === null)
        return '—';
    return currencyCode ? `${currencyCode} ${amount.toFixed(2)}` : amount.toFixed(2);
}
/**
 * What a campaign actually achieved.
 *
 * Every number here is read from recorded facts — the lane stored on each run, the delivery events, the
 * orders placed after a click — rather than computed twice in two screens. The A/B section is the only
 * part with an ACTION, and it is deliberately one click behind a suggestion: the server decides whether
 * a variant has earned the name "winner", the author decides whether to end the test.
 *
 * **The report sections are raw `<Table>`, not `DataTable`, and that is the choice rather than an oversight.**
 * Every one of them has a fixed, small set of rows read straight from the figures above it — funnel stages,
 * the steps of this campaign, the links in its messages, the lanes of its test. None is searched, sorted,
 * filtered, paged or exported, so a `DataTable` would wrap each in a toolbar and an empty state that have
 * nothing to do. The module's nine LIST screens are `DataTable`s; a report is not a list.
 */
/**
 * Where a funnel stage's people can be read, one by one.
 *
 * The funnel counts; the runs list names. Linking the two is what turns "nine people clicked" from a number
 * into a list somebody can act on, and the runs route resolves each stage from the SAME rows the funnel
 * counts, so the two always agree.
 *
 * `entered` needs no filter — it is every run. `converted` has none: an order placed afterwards is decided
 * in the sales module inside an attribution window, and deciding it a second time here is how two screens
 * start disagreeing about what an attributed order is.
 */
function stageFilter(stageKey) {
    if (stageKey === 'entered')
        return '';
    if (stageKey === 'sent')
        return 'received';
    if (stageKey === 'opened')
        return 'opened';
    if (stageKey === 'clicked')
        return 'clicked';
    return null;
}
export default function CampaignResultsPage({ params }) {
    const t = useT();
    const runLockedMutation = useLockedMarketingMutation('campaign_results');
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const campaignId = typeof params?.id === 'string' ? params.id : '';
    const [results, setResults] = React.useState(null);
    const [state, setState] = React.useState('loading');
    const [applying, setApplying] = React.useState(null);
    /**
     * The campaign's version, or null when it has not been read yet.
     *
     * Never `''`: the platform's lock falls back to the extension header only when the expected version is
     * ABSENT, so an empty string is a present value matching nothing — it switches the lock off rather than
     * weakening it. The Apply button is already disabled while this is empty, which is what keeps the two
     * consistent.
     */
    const [updatedAt, setUpdatedAt] = React.useState(null);
    const load = React.useCallback(async () => {
        try {
            const [report, campaign] = await Promise.all([
                apiCall(`/api/marketing_automation/campaigns/${campaignId}/tracking`),
                apiCall(`/api/marketing_automation/campaigns/${campaignId}`),
            ]);
            if (!report.ok || !report.result) {
                setState('error');
                return;
            }
            setResults(report.result);
            // Needed to promote a winner: the write collides with a concurrent edit exactly as a save does.
            /**
             * Null, never `''`.
             *
             * The platform's lock falls back to the extension header only when the expected version is ABSENT, so an
             * empty string is a PRESENT value that matches nothing — it does not weaken the check, it switches it
             * off, and the save that follows overwrites whatever somebody else just did. The module's own rule says
             * never default an expected-version token to `''`; this screen did.
             */
            setUpdatedAt(campaign.result?.updatedAt ?? null);
            setState('ready');
        }
        catch {
            setState('error');
        }
    }, [campaignId]);
    React.useEffect(() => {
        if (!campaignId)
            return;
        void load();
    }, [campaignId, load]);
    const applyWinner = async (winner) => {
        /**
         * Asked first, because this button edits the campaign rather than the report it sits in. The losing
         * lanes stop being walked and the test stops collecting evidence, so the sentence names both — and
         * says the previous shape is kept as a version, which is the reassurance that makes it a decision
         * somebody is willing to take.
         */
        const confirmed = await confirm({
            text: t('marketing_automation.results.confirmApplyWinner', 'Keep variant {key} and end this test? Everybody from now on gets that one, the other variants stop being used, and the campaign as it stands now is kept as a version you can return to.').replace('{key}', winner.variant),
        });
        if (!confirmed)
            return;
        setApplying(winner.stepId);
        try {
            await runLockedMutation({ optimisticLockUpdatedAt: updatedAt }, () => apiCallOrThrow(`/api/marketing_automation/campaigns/${campaignId}/apply-split-winner`, {
                method: 'POST',
                body: JSON.stringify({ updatedAt, stepId: winner.stepId, variantKey: winner.variant }),
                headers: { 'content-type': 'application/json' },
            }));
            flash(t('marketing_automation.results.winnerApplied', 'Variant {key} is now the only path.').replace('{key}', winner.variant), 'success');
            await load();
        }
        catch (error) {
            if (!extractOptimisticLockConflict(error)) {
                flash(t('marketing_automation.results.applyFailed', 'Could not promote the variant.'), 'error');
            }
            else {
                flash(t('marketing_automation.errors.conflictReload', 'Somebody else saved this record. Reload the page to see the newer version, then try again.'), 'error');
            }
        }
        finally {
            setApplying(null);
        }
    };
    if (state === 'loading') {
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(LoadingMessage, { label: t('marketing_automation.results.loading', 'Loading results…') }) }) });
    }
    if (state === 'error' || !results) {
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(ErrorMessage, { label: t('marketing_automation.results.loadFailed', 'Could not load the results.') }) }) });
    }
    /**
     * "Has anybody entered" — the one question every section below already asks before drawing itself.
     *
     * Hoisted so the KPI row can ask it too. `sent` is included because a campaign whose messages went out but
     * whose runs were since erased still has numbers worth showing.
     */
    const hasEntered = (results.funnel?.stages?.[0]?.people ?? 0) > 0 || (results.sends?.sent ?? 0) > 0;
    /**
     * A step's label from its id, read off the funnel the same response carried.
     *
     * The link report only knows step ids, and the funnel is the one place in this payload that says what each
     * step IS. Falls back to the id for a step the funnel does not list — a campaign edited since the clicks
     * were recorded — because there is nothing else true to print.
     */
    const stepLabel = (stepId) => {
        const step = results.stepFunnel.find((entry) => entry.stepId === stepId);
        return step ? t(`marketing_automation.step.${step.type}.label`, step.type) : stepId;
    };
    const splitSteps = [...new Set(results.splits.map((result) => result.stepId))];
    const winnerFor = (stepId) => results.winners.find((winner) => winner.stepId === stepId) ?? null;
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: campaignTabs(campaignId) }), _jsx("div", { className: "mb-4", children: _jsx(SectionHeader, { title: results.campaign.name, action: (_jsx("a", { className: "text-sm underline", href: `/backend/marketing/campaigns/${campaignId}/runs`, children: t('marketing_automation.runs.title', 'Runs') })) }) }), _jsxs("div", { className: "mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5", children: [_jsx(KpiCard, { title: t('marketing_automation.results.kpi.sent', 'Sent'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.results.kpi.sent', 'Sent'), body: t('marketing_automation.help.results.kpi.sent', 'Messages handed to the mail provider. It is not a delivery count: the platform gets no feedback from the provider, so a message that bounced afterwards still counts here.') })), value: results.sends.sent, footer: results.sends.suppressed > 0 ? (_jsx("span", { children: t('marketing_automation.results.suppressed', '{count} held back by send rules')
                                    .replace('{count}', String(results.sends.suppressed)) })) : undefined }), _jsx(KpiCard, { title: t('marketing_automation.results.kpi.opened', 'Opened'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.results.kpi.opened', 'Opened'), body: t('marketing_automation.help.results.kpi.opened', 'People, not opens: somebody who opens the same message four times counts once. An open is recorded by an image inside the message, so a recipient who blocks images can read it without being counted.') })), value: results.sends.sent > 0 ? (results.uniqueRecipients.opened / results.sends.sent) * 100 : null, formatValue: (value) => `${value.toFixed(1)}%`, footer: _jsx("span", { children: t('marketing_automation.results.ofSent', '{count} of {sent} recipients').replace('{count}', String(results.uniqueRecipients.opened)).replace('{sent}', String(results.sends.sent)) }) }), _jsx(KpiCard, { title: t('marketing_automation.results.kpi.clicked', 'Clicked'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.results.kpi.clicked', 'Clicked'), body: t('marketing_automation.help.results.kpi.clicked', 'People who clicked at least one tracked link, counted once however many times they clicked. The unsubscribe link is deliberately not tracked.') })), value: results.sends.sent > 0 ? (results.uniqueRecipients.clicked / results.sends.sent) * 100 : null, formatValue: (value) => `${value.toFixed(1)}%`, footer: _jsx("span", { children: t('marketing_automation.results.ofSent', '{count} of {sent} recipients').replace('{count}', String(results.uniqueRecipients.clicked)).replace('{sent}', String(results.sends.sent)) }) }), _jsx(KpiCard, { title: t('marketing_automation.results.kpi.revenue', 'Attributed revenue'), headerAction: (_jsx(HelpTip, { title: t('marketing_automation.results.kpi.revenue', 'Attributed revenue'), body: t('marketing_automation.help.results.kpi.revenue', 'Revenue from orders placed after somebody clicked this campaign, inside the window named under the number. Split equally between every campaign that customer clicked in that window.') })), value: results.attribution.length > 0 ? results.attribution[0].revenue : 0, footer: _jsxs("span", { children: [results.attribution.length > 0 && results.attribution[0].currencyCode
                                        ? `${results.attribution[0].currencyCode} · `
                                        : '', t('marketing_automation.results.attributionNote', 'linear split, {days}-day window')
                                        .replace('{days}', String(results.settings.windowDays))] }) })] }), _jsx("div", { className: "mt-3 max-w-xs", children: _jsx(KpiCard, { title: t('marketing_automation.results.stoppedEarly', 'Stopped early'), value: results.stoppedEarly ?? 0, footer: _jsx("span", { children: t('marketing_automation.results.stoppedEarlyNote', 'People who left because an exit rule matched. This is not revenue and it is not a goal.') }) }) }), (results.funnel?.stages?.[0]?.people ?? 0) > 0 ? (_jsxs("div", { className: "mb-6", children: [_jsx(SectionHeader, { title: t('marketing_automation.results.funnel', 'Funnel'), help: {
                                title: t('marketing_automation.results.funnel', 'Funnel'),
                                body: t('marketing_automation.help.results.funnel', 'Counted in people, not messages: somebody who gets three emails from this campaign counts once at each stage.'),
                            } }), _jsx("div", { className: "mb-2 text-xs text-muted-foreground", children: t('marketing_automation.results.funnelHint', 'People, not messages — one person going through the campaign once counts once at each stage.') }), _jsx(FunnelChart, { stages: results.funnel.stages.map((stage) => ({
                                key: stage.key,
                                people: stage.people,
                                label: t(`marketing_automation.results.funnel.${stage.key}`, stage.key),
                            })), stageHref: (stageKey) => {
                                const filter = stageFilter(stageKey);
                                if (filter === null)
                                    return null;
                                return `/backend/marketing/campaigns/${campaignId}/runs${filter ? `?engagement=${filter}` : ''}`;
                            }, peopleLabel: (people) => String(people), shareLabel: (share) => formatRate(share), dropLabel: (fromPrevious) => t('marketing_automation.results.funnel.continued', '{rate} carried on').replace('{rate}', formatRate(fromPrevious)) }), _jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.results.funnel.stage', 'Stage') }), _jsx(TableHead, { children: t('marketing_automation.results.funnel.people', 'People') }), _jsx(TableHead, { children: t('marketing_automation.results.funnel.fromPrevious', 'From previous') }), _jsx(TableHead, { children: t('marketing_automation.results.funnel.ofEntered', 'Of everyone who entered') })] }) }), _jsx(TableBody, { children: results.funnel.stages.map((stage) => (_jsxs(TableRow, { children: [_jsx(TableCell, { children: stageFilter(stage.key) === null ? (t(`marketing_automation.results.funnel.${stage.key}`, stage.key)) : (_jsx("a", { className: "underline", href: `/backend/marketing/campaigns/${campaignId}/runs${stageFilter(stage.key) ? `?engagement=${stageFilter(stage.key)}` : ''}`, children: t(`marketing_automation.results.funnel.${stage.key}`, stage.key) })) }), _jsx(TableCell, { className: "tabular-nums", children: stage.people }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: formatRate(stage.conversionFromPrevious) }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: formatRate(stage.shareOfEntered) })] }, stage.key))) })] }), results.funnel.hasEngagementData ? null : (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.results.funnelUntracked', 'No opens or clicks are on record for this campaign — if its messages were sent with tracking switched off, the stages below "sent" cannot be measured.') })), results.funnel.hasConversionData === false ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.results.funnelNoConversions', 'Conversions are not shown: this installation has no sales module, so purchases cannot be seen.') })) : null] })) : null, results.daily.some((point) => point.sent > 0 || point.opened > 0 || point.clicked > 0 || (point.converted ?? 0) > 0) ? (_jsxs("div", { className: "mb-6", children: [_jsx(SectionHeader, { title: t('marketing_automation.results.overTime', 'Over time'), help: {
                                title: t('marketing_automation.results.overTime', 'Over time'),
                                body: t('marketing_automation.help.results.overTime', 'The same three figures as the tiles above, broken down by day.'),
                            } }), _jsx(LineChart, { data: results.daily, index: "date", categories: results.daily.some((point) => point.converted !== undefined) ? ['sent', 'opened', 'clicked', 'converted'] : ['sent', 'opened', 'clicked'], categoryLabels: {
                                sent: t('marketing_automation.results.kpi.sent', 'Sent'),
                                opened: t('marketing_automation.results.kpi.opened', 'Opened'),
                                clicked: t('marketing_automation.results.kpi.clicked', 'Clicked'),
                                converted: t('marketing_automation.results.kpi.converted', 'Conversions'),
                            }, curveType: "monotone", showLegend: true, emptyMessage: t('marketing_automation.results.noActivity', 'Nothing has been sent yet.') })] })) : null, results.attribution.length > 1 ? (_jsxs("div", { className: "mb-6", children: [_jsx(SectionHeader, { title: t('marketing_automation.results.byCurrency', 'Attributed revenue by currency'), help: {
                                title: t('marketing_automation.results.byCurrency', 'Attributed revenue by currency'),
                                body: t('marketing_automation.help.results.byCurrency', 'Kept per currency and never summed — there are no exchange rates here.'),
                            } }), _jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.results.column.currency', 'Currency') }), _jsx(TableHead, { children: t('marketing_automation.results.column.revenue', 'Revenue') }), _jsx(TableHead, { children: t('marketing_automation.results.column.orders', 'Orders') })] }) }), _jsx(TableBody, { children: results.attribution.map((row) => (_jsxs(TableRow, { children: [_jsx(TableCell, { className: "text-muted-foreground", children: row.currencyCode ?? '—' }), _jsx(TableCell, { className: "tabular-nums text-foreground", children: row.revenue }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: row.orders })] }, `${row.campaignId}-${row.currencyCode}`))) })] })] })) : null, results.stepFunnel.some((step) => step.people > 0) ? (_jsxs("div", { className: "mb-6", children: [_jsx(SectionHeader, { title: t('marketing_automation.results.stepFunnel', 'Step by step'), help: {
                                title: t('marketing_automation.results.stepFunnel', 'Step by step'),
                                body: t('marketing_automation.help.results.stepFunnel', 'Where people stop inside the journey, in the order the campaign runs the steps.'),
                            } }), _jsx("div", { className: "mb-2 text-xs text-muted-foreground", children: t('marketing_automation.results.stepFunnelHint', 'In the order the campaign runs, so it reads the way a customer experiences it. A step inside an A/B lane is measured against the split rather than against the trunk, because only a share of people enter each lane — and so is the first step after one, since which lane somebody walked differs per person.') }), _jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.results.column.step', 'Step') }), _jsx(TableHead, { children: t('marketing_automation.results.column.people', 'People') }), _jsx(TableHead, { children: t('marketing_automation.results.column.fromPrevious', 'Of the step before') }), _jsx(TableHead, { children: t('marketing_automation.results.column.ofFirst', 'Of the first step') }), _jsx(TableHead, { children: t('marketing_automation.results.column.skipped', 'Skipped') }), _jsx(TableHead, { children: t('marketing_automation.results.column.failed', 'Failed') })] }) }), _jsx(TableBody, { children: results.stepFunnel.map((step) => (_jsxs(TableRow, { children: [_jsx(TableCell, { children: _jsxs("span", { className: step.variantKey ? 'ml-4' : undefined, title: step.stepId, children: [_jsx("span", { className: "text-sm", children: t(`marketing_automation.step.${step.type}.label`, step.type) }), step.variantKey ? (_jsx("span", { className: "ml-2 text-xs text-muted-foreground", children: t('marketing_automation.results.inLane', 'in lane {key}').replace('{key}', step.variantKey) })) : null] }) }), _jsx(TableCell, { className: "tabular-nums", children: step.people }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: formatRate(step.reachedFromPrevious) }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: formatRate(step.shareOfFirst) }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: step.skipped }), _jsx(TableCell, { className: step.failed > 0 ? 'tabular-nums text-status-error-text' : 'tabular-nums text-muted-foreground', children: step.failed })] }, `${step.variantKey ?? 'trunk'}-${step.stepId}`))) })] })] })) : null, results.links.links.length > 0 ? (_jsxs("div", { className: "mb-6", children: [_jsx(SectionHeader, { title: t('marketing_automation.results.links', 'What they clicked'), count: results.links.links.length, help: {
                                title: t('marketing_automation.results.links', 'What they clicked'),
                                body: t('marketing_automation.help.results.links', 'Which links people clicked, counted in people rather than clicks.'),
                            } }), _jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.results.column.link', 'Link') }), _jsx(TableHead, { children: t('marketing_automation.results.column.people', 'People') }), _jsx(TableHead, { children: t('marketing_automation.results.column.clicks', 'Clicks') }), _jsx(TableHead, { children: t('marketing_automation.results.column.shareOfClickers', 'Of everyone who clicked') }), _jsx(TableHead, { children: t('marketing_automation.results.column.fromStep', 'From') })] }) }), _jsx(TableBody, { children: results.links.links.map((link) => (_jsxs(TableRow, { children: [_jsx(TableCell, { className: "max-w-md truncate font-mono text-xs", title: link.url, children: link.url }), _jsx(TableCell, { className: "tabular-nums", children: link.people }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: link.clicks }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: formatRate(link.shareOfClickers) }), _jsx(TableCell, { className: "text-xs text-muted-foreground", children: link.stepIds.map((stepId) => stepLabel(stepId)).join(', ') })] }, link.url))) })] }), _jsxs("div", { className: "mt-2 text-xs text-muted-foreground", children: [t('marketing_automation.results.linksHint', 'Counted in people, so one recipient clicking four times is one person. The shares are of everyone who clicked anything in this campaign, and overlap: somebody who clicked two links is counted in both.'), results.links.truncated
                                    ? ` ${t('marketing_automation.results.linksTruncated', 'Only the most-clicked links are listed.')}`
                                    : ''] })] })) : null, _jsx(SectionHeader, { title: t('marketing_automation.results.splits', 'A/B results'), count: splitSteps.length, help: {
                        title: t('marketing_automation.results.splits', 'A/B results'),
                        body: t('marketing_automation.help.results.splits', 'Each lane measured against the people that lane reached, not against everyone in the campaign.'),
                    } }), splitSteps.length === 0 ? (_jsx("div", { className: "text-sm text-muted-foreground", children: t('marketing_automation.results.noSplits', 'This campaign has no A/B split, or nobody has entered one yet.') })) : (_jsx("div", { className: "space-y-4", children: splitSteps.map((stepId) => {
                        const lanes = results.splits.filter((result) => result.stepId === stepId);
                        const winner = winnerFor(stepId);
                        return (_jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [_jsx("span", { className: "font-mono text-xs text-muted-foreground", children: stepId }), winner ? (_jsxs("div", { className: "flex items-center gap-2", children: [_jsx(StatusBadge, { variant: "success", children: t('marketing_automation.results.winner', 'Variant {key} leads')
                                                        .replace('{key}', winner.variant) }), _jsx("span", { className: "text-xs text-muted-foreground", children: winner.metric === 'revenue'
                                                        ? t('marketing_automation.results.judgedOnRevenue', 'on revenue per recipient')
                                                        : t('marketing_automation.results.judgedOnClicks', 'on clicks per recipient') }), _jsx(Button, { size: "sm", disabled: applying !== null || !updatedAt, onClick: () => void applyWinner(winner), children: t('marketing_automation.results.applyWinner', 'End the test, keep this variant') })] })) : (_jsx("span", { className: "text-xs text-muted-foreground", children: results.settings.winnerMetric === 'revenue' && lanes.some((lane) => lane.mixedCurrency)
                                                ? t('marketing_automation.results.mixedCurrency', 'No revenue verdict: these lanes earn in more than one currency, which cannot be compared.')
                                                : t('marketing_automation.results.notEnoughData', 'Not enough data yet ({count} recipients per variant needed)')
                                                    .replace('{count}', String(results.settings.minimumSends)) }))] }), _jsxs(Table, { children: [_jsx(TableHeader, { children: _jsxs(TableRow, { children: [_jsx(TableHead, { children: t('marketing_automation.results.column.variant', 'Variant') }), _jsx(TableHead, { children: t('marketing_automation.results.column.entered', 'Entered') }), _jsx(TableHead, { children: t('marketing_automation.results.column.sent', 'Sent') }), _jsx(TableHead, { children: t('marketing_automation.results.column.reached', 'Reached') }), _jsx(TableHead, { children: t('marketing_automation.results.column.openRate', 'Open rate') }), _jsx(TableHead, { children: t('marketing_automation.results.column.clickRate', 'Click rate') }), _jsx(TableHead, { children: t('marketing_automation.results.column.revenue', 'Revenue') }), _jsx(TableHead, { children: t('marketing_automation.results.column.revenuePerRecipient', 'Per recipient') })] }) }), _jsx(TableBody, { children: lanes.map((laneResult) => (_jsxs(TableRow, { children: [_jsxs(TableCell, { children: [laneResult.label
                                                                ? `${t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', laneResult.variant.toUpperCase())} — ${laneResult.label}`
                                                                : t('marketing_automation.canvas.variant.letter', 'Variant {letter}').replace('{letter}', laneResult.variant.toUpperCase()), laneResult.hasSteps ? null : (_jsx("span", { className: "ml-2 text-xs text-muted-foreground", children: t('marketing_automation.results.holdout', 'control — sends nothing') }))] }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: laneResult.runs }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: laneResult.sends }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: laneResult.reached }), _jsx(TableCell, { className: "tabular-nums text-muted-foreground", children: formatRate(laneResult.openRate) }), _jsx(TableCell, { className: results.settings.winnerMetric === 'revenue' ? 'tabular-nums text-muted-foreground' : 'tabular-nums', children: formatRate(laneResult.clickRate) }), _jsxs(TableCell, { className: "tabular-nums text-muted-foreground", children: [formatMoney(laneResult.revenue, laneResult.currencyCode), laneResult.mixedCurrency ? (_jsx("span", { className: "ml-2 text-xs", children: t('marketing_automation.results.multiCurrency', 'mixed currencies') })) : null] }), _jsx(TableCell, { className: results.settings.winnerMetric === 'revenue' ? 'tabular-nums' : 'tabular-nums text-muted-foreground', children: formatMoney(laneResult.revenuePerRecipient, laneResult.currencyCode) })] }, laneResult.variant))) })] })] }, stepId));
                    }) })), _jsx("div", { className: "mt-6", children: _jsx(BanditPanel, { campaignId: campaignId }) }), ConfirmDialogElement] }) }));
}
